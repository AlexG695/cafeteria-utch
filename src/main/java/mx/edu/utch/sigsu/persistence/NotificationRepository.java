package mx.edu.utch.sigsu.persistence;

import mx.edu.utch.sigsu.domain.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findByServiceRequestId(Long requestId);
    List<Notification> findByRecipientId(Long recipientId);
    Optional<Notification> findFirstByServiceRequestIdOrderByCreatedAtDescIdDesc(Long requestId);
}
