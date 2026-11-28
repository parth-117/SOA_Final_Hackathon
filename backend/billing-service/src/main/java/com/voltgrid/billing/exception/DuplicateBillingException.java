package com.voltgrid.billing.exception;

public class DuplicateBillingException extends RuntimeException {
    public DuplicateBillingException(String message) {
        super(message);
    }
}
