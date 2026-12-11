package com.kitepay.backend.service;

import com.kitepay.backend.ai.agents.KiteGuardAgent;
import com.kitepay.backend.dto.SendMoneyRequest;
import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.Transaction;
import com.kitepay.backend.model.User;
import com.kitepay.backend.model.Wallet;
import com.kitepay.backend.repository.TransactionRepository;
import com.kitepay.backend.repository.UserRepository;
import com.kitepay.backend.repository.WalletRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class PaymentServiceTest {

    private final UserRepository userRepository = mock(UserRepository.class);
    private final WalletRepository walletRepository = mock(WalletRepository.class);
    private final TransactionRepository transactionRepository = mock(TransactionRepository.class);
    private final KiteGuardAgent kiteGuard = mock(KiteGuardAgent.class);
    private final PaymentService paymentService =
            new PaymentService(userRepository, walletRepository, transactionRepository, kiteGuard);

    private final User sender = mock(User.class);
    private final User receiver = mock(User.class);
    private final Wallet senderWallet = mock(Wallet.class);
    private final Wallet receiverWallet = mock(Wallet.class);

    @BeforeEach
    void setUp() {
        when(sender.getId()).thenReturn(1L);
        when(sender.getKitepayId()).thenReturn("dikshith@kite");
        when(sender.getFullName()).thenReturn("Dikshith");
        when(receiver.getId()).thenReturn(2L);
        when(receiver.getKitepayId()).thenReturn("amma@kite");
        when(receiver.getFullName()).thenReturn("Amma");

        when(userRepository.findByKitepayId("amma@kite")).thenReturn(Optional.of(receiver));
        when(userRepository.findByKitepayId("dikshith@kite")).thenReturn(Optional.of(sender));

        when(senderWallet.getUser()).thenReturn(sender);
        when(receiverWallet.getUser()).thenReturn(receiver);
        when(walletRepository.findByUserIdForUpdate(1L)).thenReturn(Optional.of(senderWallet));
        when(walletRepository.findByUserIdForUpdate(2L)).thenReturn(Optional.of(receiverWallet));

        when(transactionRepository.findByIdempotencyKey(anyString())).thenReturn(Optional.empty());
        when(transactionRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(kiteGuard.assess(any(), any(), any()))
                .thenReturn(new KiteGuardAgent.Assessment(0, KiteGuardAgent.Level.LOW, List.of()));
    }

    private SendMoneyRequest pay(String to, String amount) {
        return new SendMoneyRequest(to, new BigDecimal(amount), "test");
    }

    @Test
    @DisplayName("Moves money from sender to receiver and records it for KiteGuard")
    void movesMoney() {
        when(senderWallet.getBalance()).thenReturn(new BigDecimal("500.00"));
        when(receiverWallet.getBalance()).thenReturn(new BigDecimal("0.00"));

        paymentService.sendMoney(sender, pay("amma@kite", "100"), "key-1");

        verify(senderWallet).setBalance(new BigDecimal("400.00"));
        verify(receiverWallet).setBalance(new BigDecimal("100.00"));
        verify(transactionRepository).save(any(Transaction.class));
        verify(kiteGuard).recordPayment(1L);
    }

    @Test
    @DisplayName("Blocks a payment bigger than the balance, and no money moves")
    void insufficientBalance() {
        when(senderWallet.getBalance()).thenReturn(new BigDecimal("50.00"));

        assertThatThrownBy(() -> paymentService.sendMoney(sender, pay("amma@kite", "100"), "key-2"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Insufficient balance");
        verify(senderWallet, never()).setBalance(any());
        verify(transactionRepository, never()).save(any());
    }

    @Test
    @DisplayName("You can't pay yourself")
    void cannotPaySelf() {
        assertThatThrownBy(() -> paymentService.sendMoney(sender, pay("dikshith@kite", "100"), "key-3"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("yourself");
    }

    @Test
    @DisplayName("KiteGuard HIGH risk blocks the payment before any wallet is locked")
    void kiteGuardBlocks() {
        when(kiteGuard.assess(any(), any(), any()))
                .thenReturn(new KiteGuardAgent.Assessment(75, KiteGuardAgent.Level.HIGH, List.of("is a large amount")));
        when(kiteGuard.explain(any(), any(), any())).thenReturn("This looks unusual.");

        assertThatThrownBy(() -> paymentService.sendMoney(sender, pay("amma@kite", "100"), "key-4"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("KiteGuard paused");
        verify(walletRepository, never()).findByUserIdForUpdate(anyLong());
    }

    @Test
    @DisplayName("Same idempotency key twice (double tap) never pays twice")
    void idempotentReplay() {
        Transaction existing = Transaction.builder()
                .referenceId("KPABC123")
                .sender(sender).receiver(receiver)
                .amount(new BigDecimal("100.00")).currency("INR")
                .type(Transaction.Type.P2P).status(Transaction.Status.SUCCESS)
                .build();
        when(transactionRepository.findByIdempotencyKey("key-5")).thenReturn(Optional.of(existing));

        var result = paymentService.sendMoney(sender, pay("amma@kite", "100"), "key-5");

        assertThat(result).isNotNull();
        verify(walletRepository, never()).findByUserIdForUpdate(anyLong());
        verify(transactionRepository, never()).save(any());
    }
}