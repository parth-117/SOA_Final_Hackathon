package com.voltgrid.session.event;

import com.voltgrid.session.client.BillingClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class BillingDispatchListener {

    private static final Logger log = LoggerFactory.getLogger(BillingDispatchListener.class);

    private final BillingClient billingClient;

    public BillingDispatchListener(BillingClient billingClient) {
        this.billingClient = billingClient;
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onSessionCompleted(SessionCompletedNotification notification) {
        try {
            billingClient.processSessionCompleted(notification.authorizationHeader(), notification.payload());
            log.info("Dispatched async billing event for sessionId={}", notification.payload().sessionId());
        } catch (Exception ex) {
            log.error("Failed to dispatch async billing event for sessionId={}: {}",
                    notification.payload().sessionId(), ex.getMessage());
        }
    }
}
