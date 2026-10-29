package mx.edu.utch.sigsu;

import mx.edu.utch.sigsu.domain.Notification;
import mx.edu.utch.sigsu.domain.ServiceRequest;
import mx.edu.utch.sigsu.domain.Student;
import mx.edu.utch.sigsu.notifications.NotificationService;
import mx.edu.utch.sigsu.persistence.NotificationRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private ObjectProvider<org.springframework.mail.javamail.JavaMailSender> mailSenderProvider;

    @InjectMocks
    private NotificationService notificationService;

    @Test
    @DisplayName("In simulation mode, notification delivery status is SENT without invoking SMTP")
    void testSendRequestNotification_SimulationMode() {
        ReflectionTestUtils.setField(notificationService, "simulationMode", true);

        Student student = new Student();
        student.setFullName("Jose Alejandro Garcia Alvidrez");
        student.setEmail("alex.garcia@utch.edu.mx");

        ServiceRequest request = ServiceRequest.builder()
                .folio("SIGSU-8F4A2C19")
                .build();

        when(notificationRepository.save(any(Notification.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Notification notification = notificationService.sendRequestNotification(request, student, "REQUEST_CREATED");

        assertNotNull(notification);
        assertEquals("SENT", notification.getDeliveryStatus());
        assertNotNull(notification.getSentAt());
        verify(notificationRepository, times(1)).save(any(Notification.class));
    }
}
