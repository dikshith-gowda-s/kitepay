package com.kitepay.backend.repository;

import com.kitepay.backend.model.Feedback;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FeedbackRepository extends JpaRepository<Feedback, Long> {

    List<Feedback> findByUserIdOrderByCreatedAtDesc(Long userId);

    /** Support team view: urgent tickets first, newest first. */
    List<Feedback> findAllByOrderByPriorityDescCreatedAtDesc();
}