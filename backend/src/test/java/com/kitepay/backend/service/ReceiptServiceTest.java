package com.kitepay.backend.service;

import com.kitepay.backend.model.Transaction;
import com.kitepay.backend.model.User;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ReceiptServiceTest {

    private final EntityManager em = mock(EntityManager.class, RETURNS_DEEP_STUBS);
    private final ReceiptService service = new ReceiptService(em, "test-master-secret");

    private final User payer = mock(User.class);
    private final User shop = mock(User.class);
    private final User stranger = mock(User.class);
    private Transaction tx;

    @BeforeEach
    void setUp() {
        when(payer.getId()).thenReturn(1L);
        when(payer.getFullName()).thenReturn("Dikshith");
        when(payer.getKitepayId()).thenReturn("dikshith@kite");
        when(shop.getId()).thenReturn(2L);
        when(shop.getFullName()).thenReturn("Amma's Shop");
        when(shop.getKitepayId()).thenReturn("shop@kite");
        when(stranger.getId()).thenReturn(3L);

        tx = Transaction.builder()
                .referenceId("KP123456789ABC")
                .sender(payer).receiver(shop)
                .amount(new BigDecimal("250.00")).currency("INR")
                .type(Transaction.Type.P2P).status(Transaction.Status.SUCCESS)
                .build();
        when(em.createQuery(anyString(), eq(Transaction.class)).setParameter(anyString(), any()).getResultStream())
                .thenAnswer(inv -> Stream.of(tx));
    }

    private String realQr() {
        return service.receipt(payer, "KP123456789ABC").qr();
    }

    @Test
    @DisplayName("A real receipt scanned by the receiver is GENUINE")
    void genuine() {
        assertThat(service.verify(shop, realQr()).status()).isEqualTo("GENUINE");
    }

    @Test
    @DisplayName("Someone else's real receipt is flagged as NOT YOURS")
    void notYours() {
        assertThat(service.verify(stranger, realQr()).status()).isEqualTo("GENUINE_NOT_YOURS");
    }

    @Test
    @DisplayName("Editing the amount breaks the signature: FAKE")
    void editedAmountIsFake() {
        String edited = realQr().replace("a=250.00", "a=2500.00");
        var result = service.verify(shop, edited);
        assertThat(result.status()).isEqualTo("FAKE");
        assertThat(result.message()).contains("edited or forged");
    }

    @Test
    @DisplayName("A made-up signature is FAKE")
    void forgedSignatureIsFake() {
        String forged = realQr().replaceAll("s=[^&]+", "s=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
        assertThat(service.verify(shop, forged).status()).isEqualTo("FAKE");
    }

    @Test
    @DisplayName("A receipt signed with a different secret key is FAKE")
    void differentKeyIsFake() {
        ReceiptService attacker = new ReceiptService(em, "attacker-secret");
        String attackerQr = attacker.receipt(payer, "KP123456789ABC").qr();
        assertThat(service.verify(shop, attackerQr).status()).isEqualTo("FAKE");
    }

    @Test
    @DisplayName("Anything that isn't a KitePay receipt is FAKE")
    void notAReceipt() {
        assertThat(service.verify(shop, "upi://pay?pa=someone@okaxis").status()).isEqualTo("FAKE");
    }
}