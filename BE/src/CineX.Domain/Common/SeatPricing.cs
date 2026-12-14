namespace CineX.Domain.Common;

/// <summary>Giá vé theo loại hàng ghế (VND).</summary>
public static class SeatPricing
{
    public const int Regular = 120_000;
    public const int Vip = 150_000;

    public static int PriceOf(string? rowType) => RowTypes.IsVip(rowType) ? Vip : Regular;
}
