package mx.edu.utch.sigsu.notifications;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import mx.edu.utch.sigsu.domain.Notification;
import mx.edu.utch.sigsu.domain.ServiceRequest;
import mx.edu.utch.sigsu.domain.User;
import mx.edu.utch.sigsu.persistence.NotificationRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;

    @Value("${sigsu.mail.simulation-mode:true}")
    private boolean simulationMode;

    @Transactional(propagation = Propagation.REQUIRED)
    public Notification sendRequestNotification(ServiceRequest request, User recipient, String type) {
        Notification notification = Notification.builder()
                .serviceRequest(request)
                .recipient(recipient)
                .recipientEmail(recipient.getEmail())
                .type(type)
                .createdAt(LocalDateTime.now())
                .build();

        if (simulationMode) {
            log.info("SIMULATION MODE: Email notification '{}' successfully simulated for recipient {}",
                    type, recipient.getEmail());
            notification.setSentAt(LocalDateTime.now());
            notification.setDeliveryStatus("SENT");
        } else {
            JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
            if (mailSender != null) {
                try {
                    SimpleMailMessage message = new SimpleMailMessage();
                    message.setTo(recipient.getEmail());
                    message.setSubject("SIGSU - Notification: " + type + " [" + request.getFolio() + "]");
                    message.setText(String.format(
                            "Dear %s,\n\nYour service request '%s' (Status: %s) has an update.\n" +
                            "Category: %s\nAssigned Area: %s\n\nKind regards,\nUniversity Student Services (SIGSU)",
                            recipient.getFullName(),
                            request.getFolio(),
                            request.getStatus(),
                            request.getServiceCategory().getName(),
                            request.getArea().getName()
                    ));
                    mailSender.send(message);
                    notification.setSentAt(LocalDateTime.now());
                    notification.setDeliveryStatus("SENT");
                    log.info("Email notification '{}' successfully sent to {}", type, recipient.getEmail());
                } catch (Exception ex) {
                    log.warn("SMTP failure for recipient {} on notification '{}'. Error: {}. Marking as PENDING_RETRY.",
                            recipient.getEmail(), type, ex.getMessage());
                    notification.setDeliveryStatus("PENDING_RETRY");
                }
            } else {
                log.info("No JavaMailSender configured; recording notification as SENT in fallback mode.");
                notification.setSentAt(LocalDateTime.now());
                notification.setDeliveryStatus("SENT");
            }
        }

        return notificationRepository.save(notification);
    }
}
