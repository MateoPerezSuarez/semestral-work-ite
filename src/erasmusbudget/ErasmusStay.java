package erasmusbudget;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import erasmusbudget.Expense.Category;

/**
 * One Erasmus period in a city, with its movements and its budget.
 * Maps to "stays" (+ "category_limits" for monthlyLimits).
 */
public class ErasmusStay {
    private final UUID id;
    private final String city;
    private final String country;
    private final String university;
    private final LocalDate startDate;
    private final LocalDate endDate;
    private final String localCurrency;

    private final List<Transaction> transactions = new ArrayList<>();
    private double totalLimit; // 0 = no budget set
    private final Map<Category, Double> monthlyLimits = new EnumMap<>(Category.class);

    public ErasmusStay(String city, String country, String university,
                       LocalDate startDate, LocalDate endDate, String localCurrency) {
        if (startDate == null || endDate == null) {
            throw new IllegalArgumentException("Start and end dates are required");
        }
        if (endDate.isBefore(startDate)) {
            throw new IllegalArgumentException("End date cannot be before start date");
        }
        this.id = UUID.randomUUID();
        this.city = city;
        this.country = country;
        this.university = university;
        this.startDate = startDate;
        this.endDate = endDate;
        this.localCurrency = localCurrency;
    }

    public void addTransaction(Transaction transaction) {
        transactions.add(transaction);
    }

    // ---------- Budget ----------

    public void setBudget(double totalLimit) {
        if (totalLimit <= 0) {
            throw new IllegalArgumentException("Total limit must be greater than 0");
        }
        this.totalLimit = totalLimit;
    }

    public void setCategoryLimit(Category category, double monthlyLimit) {
        if (monthlyLimit <= 0) {
            throw new IllegalArgumentException("Monthly limit must be greater than 0");
        }
        monthlyLimits.put(category, monthlyLimit);
    }

    /** Money left from the total budget of the stay. */
    public double getRemaining() {
        return totalLimit - getTotalSpent();
    }

    /** Money left this month for one category. */
    public double getRemaining(Category category) {
        if (!monthlyLimits.containsKey(category)) {
            throw new IllegalArgumentException("No limit set for " + category);
        }
        return monthlyLimits.get(category) - getSpentThisMonth(category);
    }

    public boolean isOverBudget(Category category) {
        return monthlyLimits.containsKey(category) && getRemaining(category) < 0;
    }

    // ---------- Balance and spending ----------

    /** Incomes minus expenses. */
    public double getBalance() {
        double balance = 0;
        for (Transaction t : transactions) {
            balance += t.getSignedAmount(); // polymorphism: each subclass gives its sign
        }
        return balance;
    }

    public double getTotalSpent() {
        double spent = 0;
        for (Transaction t : transactions) {
            if (t instanceof Expense) {
                spent += t.getAmount();
            }
        }
        return spent;
    }

    /** Spending in one category during the whole stay. */
    public double getSpentIn(Category category) {
        double spent = 0;
        for (Transaction t : transactions) {
            if (t instanceof Expense && ((Expense) t).getCategory() == category) {
                spent += t.getAmount();
            }
        }
        return spent;
    }

    private double getSpentThisMonth(Category category) {
        YearMonth thisMonth = YearMonth.now();
        double spent = 0;
        for (Transaction t : transactions) {
            if (t instanceof Expense && ((Expense) t).getCategory() == category
                    && YearMonth.from(t.getDate()).equals(thisMonth)) {
                spent += t.getAmount();
            }
        }
        return spent;
    }

    /** Days left including today (0 when the stay is over). */
    public int getDaysLeft() {
        LocalDate today = LocalDate.now();
        if (today.isAfter(endDate)) {
            return 0;
        }
        LocalDate from = today.isBefore(startDate) ? startDate : today;
        return (int) ChronoUnit.DAYS.between(from, endDate) + 1;
    }

    /** "How much can I spend today": balance split over the days left. */
    public double getDailyAllowance() {
        int daysLeft = getDaysLeft();
        if (daysLeft == 0) {
            return 0;
        }
        return Math.max(0, getBalance() / daysLeft);
    }

    // ---------- Getters ----------

    public UUID getId() {
        return id;
    }

    public String getCity() {
        return city;
    }

    public String getCountry() {
        return country;
    }

    public String getUniversity() {
        return university;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public String getLocalCurrency() {
        return localCurrency;
    }

    public double getTotalLimit() {
        return totalLimit;
    }

    public List<Transaction> getTransactions() {
        return Collections.unmodifiableList(transactions);
    }
}
