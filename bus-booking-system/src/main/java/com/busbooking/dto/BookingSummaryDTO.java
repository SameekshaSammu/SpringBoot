package com.busbooking.dto;

import java.math.BigDecimal;

/** Aggregate numbers shown in the page header. */
public class BookingSummaryDTO {

    private final long totalTickets;
    private final BigDecimal totalRevenue;
    private final long busCount;
    private final long routeCount;

    public BookingSummaryDTO(long totalTickets, BigDecimal totalRevenue, long busCount, long routeCount) {
        this.totalTickets = totalTickets;
        this.totalRevenue = totalRevenue;
        this.busCount = busCount;
        this.routeCount = routeCount;
    }

    public long getTotalTickets() { return totalTickets; }
    public BigDecimal getTotalRevenue() { return totalRevenue; }
    public long getBusCount() { return busCount; }
    public long getRouteCount() { return routeCount; }
}
