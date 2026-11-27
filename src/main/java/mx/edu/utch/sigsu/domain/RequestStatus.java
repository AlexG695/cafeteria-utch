package mx.edu.utch.sigsu.domain;

public enum RequestStatus {
    REGISTERED,
    IN_REVIEW,
    IN_PROGRESS,
    ATTENDED,
    CLOSED,
    REJECTED;

    public boolean canTransitionTo(RequestStatus target) {
        if (target == null || this == target) {
            return false;
        }
        return switch (this) {
            case REGISTERED -> target == IN_REVIEW || target == IN_PROGRESS || target == ATTENDED || target == REJECTED;
            case IN_REVIEW -> target == IN_PROGRESS || target == ATTENDED || target == REJECTED;
            case IN_PROGRESS -> target == ATTENDED || target == CLOSED || target == REJECTED;
            case ATTENDED -> target == CLOSED;
            case CLOSED, REJECTED -> false;
        };
    }
}
