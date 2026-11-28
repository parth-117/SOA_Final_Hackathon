package com.voltgrid.session.client;

import com.voltgrid.session.dto.BillingResponse;
import com.voltgrid.session.dto.SessionCompletedEvent;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;

@FeignClient(name = "billing-service")
public interface BillingClient {

    @PostMapping("/api/billings/session-completed")
    BillingResponse processSessionCompleted(
            @RequestHeader(value = "Authorization", required = false) String authorizationHeader,
            @RequestBody SessionCompletedEvent event);
}
