package com.voltgrid.user.service;

import com.voltgrid.user.dto.AuthResponse;
import com.voltgrid.user.dto.LoginRequest;
import com.voltgrid.user.dto.RegisterRequest;
import com.voltgrid.user.dto.UserResponse;
import com.voltgrid.user.dto.UserUpdateRequest;
import com.voltgrid.user.entity.Role;
import com.voltgrid.user.entity.User;
import com.voltgrid.user.exception.DuplicateResourceException;
import com.voltgrid.user.exception.ResourceNotFoundException;
import com.voltgrid.user.repository.UserRepository;
import com.voltgrid.user.security.AuthenticatedUser;
import com.voltgrid.user.security.JwtService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateResourceException("Email is already registered: " + normalizedEmail);
        }

        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setRole(request.role() != null ? request.role() : Role.USER);

        User saved = userRepository.save(user);
        String token = jwtService.generateToken(saved);
        return new AuthResponse(token, "Bearer", jwtService.getExpirationMs(), toResponse(saved));
    }

    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, "Bearer", jwtService.getExpirationMs(), toResponse(user));
    }

    public List<UserResponse> getAllUsers() {
        return userRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    public UserResponse getUserById(Long userId, AuthenticatedUser currentUser) {
        ensureCanView(userId, currentUser);
        return toResponse(findUserOrThrow(userId));
    }

    @Transactional
    public UserResponse updateUser(Long userId, UserUpdateRequest request, AuthenticatedUser currentUser) {
        ensureSelfOrAdmin(userId, currentUser);
        User user = findUserOrThrow(userId);

        if (request.name() != null && !request.name().isBlank()) {
            user.setName(request.name().trim());
        }
        if (request.email() != null && !request.email().isBlank()) {
            String normalizedEmail = request.email().trim().toLowerCase();
            if (!normalizedEmail.equals(user.getEmail()) && userRepository.existsByEmail(normalizedEmail)) {
                throw new DuplicateResourceException("Email is already registered: " + normalizedEmail);
            }
            user.setEmail(normalizedEmail);
        }
        if (request.password() != null && !request.password().isBlank()) {
            user.setPassword(passwordEncoder.encode(request.password()));
        }
        if (request.role() != null && request.role() != user.getRole()) {
            if (!"ADMIN".equals(currentUser.role())) {
                throw new AccessDeniedException("Only ADMIN can modify user roles");
            }
            user.setRole(request.role());
        }

        return toResponse(userRepository.save(user));
    }

    @Transactional
    public void deleteUser(Long userId, AuthenticatedUser currentUser) {
        ensureSelfOrAdmin(userId, currentUser);
        User user = findUserOrThrow(userId);
        userRepository.delete(user);
    }

    private User findUserOrThrow(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
    }

    private void ensureCanView(Long targetUserId, AuthenticatedUser currentUser) {
        if ("ADMIN".equals(currentUser.role()) || "OPERATOR".equals(currentUser.role())) {
            return;
        }
        if (!targetUserId.equals(currentUser.userId())) {
            throw new AccessDeniedException("You are not authorized to access this user profile");
        }
    }

    private void ensureSelfOrAdmin(Long targetUserId, AuthenticatedUser currentUser) {
        if ("ADMIN".equals(currentUser.role())) {
            return;
        }
        if (!targetUserId.equals(currentUser.userId())) {
            throw new AccessDeniedException("You are not authorized to modify this user");
        }
    }

    private UserResponse toResponse(User user) {
        return new UserResponse(user.getUserId(), user.getName(), user.getEmail(), user.getRole());
    }
}
