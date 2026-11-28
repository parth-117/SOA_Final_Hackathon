package com.voltgrid.user.dto;

import com.voltgrid.user.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

public record UserUpdateRequest(
        @Size(min = 2, max = 100, message = "Name must be between 2 and 100 characters")
        String name,

        @Email(message = "Email must be valid")
        String email,

        @Size(min = 6, max = 100, message = "Password must be at least 6 characters")
        String password,

        Role role
) {
}
