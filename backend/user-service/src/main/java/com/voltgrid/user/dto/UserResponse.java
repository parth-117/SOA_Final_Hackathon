package com.voltgrid.user.dto;

import com.voltgrid.user.entity.Role;

public record UserResponse(
        Long userId,
        String name,
        String email,
        Role role
) {
}
