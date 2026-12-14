namespace CineX.Infrastructure.Bookings;

/// <summary>
/// Giữ chỗ tạm thời trong lúc khách thanh toán (bộ nhớ của tiến trình API, singleton).
/// Ghế đang được người khác giữ hiển thị như đã đặt và không thể thanh toán trùng.
/// </summary>
public sealed class SeatHoldStore
{
    private sealed record Hold(string OrderId, int UserId, DateTime ExpiresAt);

    private readonly object _gate = new();
    private readonly Dictionary<int, Dictionary<int, Hold>> _holds = new();

    public HashSet<int> HeldByOthers(int showtimeId, int? userId)
    {
        lock (_gate)
        {
            Purge(showtimeId);
            return _holds.TryGetValue(showtimeId, out var seats)
                ? seats.Where(kv => kv.Value.UserId != userId).Select(kv => kv.Key).ToHashSet()
                : [];
        }
    }

    /// <summary>Giữ các ghế cho đơn mới; bỏ các ghế người này đang giữ trước đó trong cùng suất.</summary>
    public bool TryHold(int showtimeId, IReadOnlyCollection<int> seatIds, int userId, string orderId, DateTime expiresAt)
    {
        lock (_gate)
        {
            Purge(showtimeId);
            if (!_holds.TryGetValue(showtimeId, out var seats)) _holds[showtimeId] = seats = new();
            if (seatIds.Any(id => seats.TryGetValue(id, out var h) && h.UserId != userId)) return false;

            foreach (var key in seats.Where(kv => kv.Value.UserId == userId).Select(kv => kv.Key).ToList())
                seats.Remove(key);
            foreach (var id in seatIds) seats[id] = new Hold(orderId, userId, expiresAt);
            return true;
        }
    }

    public void Release(string orderId)
    {
        lock (_gate)
        {
            foreach (var seats in _holds.Values)
                foreach (var key in seats.Where(kv => kv.Value.OrderId == orderId).Select(kv => kv.Key).ToList())
                    seats.Remove(key);
        }
    }

    /// <summary>Bỏ mọi ghế người này đang giữ ở suất chiếu. Đơn nháp vẫn còn: nếu VNPay vẫn báo thanh toán, bước xuất vé tự kiểm tra trùng ghế.</summary>
    public void ReleaseUser(int showtimeId, int userId)
    {
        lock (_gate)
        {
            if (!_holds.TryGetValue(showtimeId, out var seats)) return;
            foreach (var key in seats.Where(kv => kv.Value.UserId == userId).Select(kv => kv.Key).ToList())
                seats.Remove(key);
        }
    }

    private void Purge(int showtimeId)
    {
        if (!_holds.TryGetValue(showtimeId, out var seats)) return;
        var now = DateTime.UtcNow;
        foreach (var key in seats.Where(kv => kv.Value.ExpiresAt <= now).Select(kv => kv.Key).ToList())
            seats.Remove(key);
    }
}
