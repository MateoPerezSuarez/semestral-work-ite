package erasmusbudget;

import java.time.LocalDate;

public class Expense extends Transaction {

    public enum Category {
        HOUSING, FOOD, TRANSPORT, LEISURE, TRAVEL, UNIVERSITY, OTHER
    }

    public enum PaymentMethod {
        CASH, CARD, BANK_TRANSFER, BIZUM
    }

    private final Category category;
    private final PaymentMethod paymentMethod;

    public Expense(double amount, LocalDate date, String description,
                   Category category, PaymentMethod paymentMethod) {
        super(amount, date, description);
        if (category == null) {
            throw new IllegalArgumentException("An expense needs a category");
        }
        this.category = category;
        this.paymentMethod = paymentMethod;
    }

    @Override
    public double getSignedAmount() {
        return -getAmount();
    }

    public Category getCategory() {
        return category;
    }

    public PaymentMethod getPaymentMethod() {
        return paymentMethod;
    }
}
