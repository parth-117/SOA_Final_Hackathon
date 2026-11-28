package com.voltgrid.session.event;

import com.voltgrid.session.dto.SessionCompletedEvent;

public record SessionCompletedNotification(
        SessionCompletedEvent payload,
        String authorizationHeader
) {
}
