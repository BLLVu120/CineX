using CineX.Application.Bookings.Services;
using CineX.Application.Common;
using CineX.Application.Movies.Services;
using CineX.Application.Showtimes.Services;
using CineX.Domain.Common;

namespace CineX.Tests.Unit;

public class StatusRulesTests
{
    [Theory]
    [InlineData("Canceled", true)]
    [InlineData("Cancelled", true)]
    [InlineData("Pending", false)]
    [InlineData(null, false)]
    public void BookingStatuses_IsCanceled(string? status, bool expected)
        => Assert.Equal(expected, BookingStatuses.IsCanceled(status));

    [Theory]
    [InlineData(null, true)]
    [InlineData("Available", true)]
    [InlineData("Inactive", false)]
    public void SeatStatuses_IsSellable(string? status, bool expected)
        => Assert.Equal(expected, SeatStatuses.IsSellable(status));

    [Theory]
    [InlineData(null, true)]
    [InlineData("Active", true)]
    [InlineData("Inactive", false)]
    public void RoomStatuses_IsActive(string? status, bool expected)
        => Assert.Equal(expected, RoomStatuses.IsActive(status));

    [Theory]
    [InlineData("VIP", true)]
    [InlineData("vip", true)]
    [InlineData("Regular", false)]
    [InlineData(null, false)]
    public void RowTypes_IsVip(string? type, bool expected) => Assert.Equal(expected, RowTypes.IsVip(type));

    [Fact]
    public void SeatPricing_UsesVipPriceOnlyForVipRows()
    {
        Assert.Equal(SeatPricing.Vip, SeatPricing.PriceOf("VIP"));
        Assert.Equal(SeatPricing.Regular, SeatPricing.PriceOf("Regular"));
        Assert.Equal(SeatPricing.Regular, SeatPricing.PriceOf(null));
    }

    [Fact]
    public void MovieStatuses_HasOnlyActiveAndInactive()
        => Assert.Equal(["Active", "Inactive"], MovieStatuses.All);

    [Theory]
    [InlineData(1, "Admin")]
    [InlineData(2, "Customer")]
    [InlineData(3, "Owner")]
    [InlineData(4, "Staff")]
    [InlineData(null, "Customer")]
    [InlineData(99, "Customer")]
    public void SystemRoles_NameOf(int? id, string expected) => Assert.Equal(expected, SystemRoles.NameOf(id));

    [Fact]
    public void SystemRoles_ManagementIsOwnerAndAdmin() => Assert.Equal("Owner,Admin", SystemRoles.Management);
}

public class BookingRulesTests
{
    [Theory]
    [InlineData(100_000, 10, 10_000)]
    [InlineData(100_000, 0, 0)]
    [InlineData(100_000, 100, 100_000)]
    [InlineData(100_000, 150, 100_000)] // giới hạn 100%
    [InlineData(100_000, -5, 0)]
    [InlineData(5, 50, 3)] // 2.5 làm tròn lên
    public void DiscountAmount_ClampsAndRounds(int subtotal, int percent, int expected)
        => Assert.Equal(expected, BookingRules.DiscountAmount(subtotal, percent));

    [Fact]
    public void EffectiveStatus_CanceledAlwaysCanceled()
    {
        Assert.Equal("Canceled", BookingRules.EffectiveStatus("Cancelled", DateTime.Today, TimeSpan.Zero, DateTime.Now));
        Assert.Equal("Canceled", BookingRules.EffectiveStatus("Canceled", null, null, DateTime.Now));
    }

    [Fact]
    public void EffectiveStatus_PendingAfterShowEndIsExpired()
    {
        var now = new DateTime(2026, 1, 2, 12, 0, 0);
        Assert.Equal("Expired", BookingRules.EffectiveStatus("Pending", new DateTime(2026, 1, 2), new TimeSpan(11, 0, 0), now));
        Assert.Equal("Pending", BookingRules.EffectiveStatus("Pending", new DateTime(2026, 1, 2), new TimeSpan(13, 0, 0), now));
        Assert.Equal("Expired", BookingRules.EffectiveStatus("Pending", new DateTime(2026, 1, 1), null, now));
    }

    [Fact]
    public void EffectiveStatus_KeepsOtherStatusesAndDefaultsToPending()
    {
        var now = new DateTime(2026, 1, 2);
        Assert.Equal("Confirmed", BookingRules.EffectiveStatus("Confirmed", new DateTime(2025, 1, 1), null, now));
        Assert.Equal("Pending", BookingRules.EffectiveStatus(null, null, null, now));
        Assert.Equal("Pending", BookingRules.EffectiveStatus("Pending", null, null, now));
    }

    [Fact]
    public void NewTicketCode_IsTwoLettersAndSixDigits()
    {
        for (var i = 0; i < 50; i++)
            Assert.Matches("^[A-HJ-NP-Z]{2}[0-9]{6}$", BookingRules.NewTicketCode());
    }
}

public class ShowtimePolicyTests
{
    [Fact]
    public void ScreeningLength_AddsFifteenMinutesOfAds()
        => Assert.Equal(TimeSpan.FromMinutes(135), ShowtimePolicy.ScreeningLength(TimeSpan.FromMinutes(120)));

    [Fact]
    public void FitsInDay_EndMustBeBeforeMidnight()
    {
        Assert.True(ShowtimePolicy.FitsInDay(new TimeSpan(21, 0, 0), TimeSpan.FromMinutes(120)));
        Assert.False(ShowtimePolicy.FitsInDay(new TimeSpan(22, 30, 0), TimeSpan.FromMinutes(120)));
    }

    [Theory]
    [InlineData(10, 12, 12, 14, true)] // chạm điểm cũng tính là trùng
    [InlineData(10, 12, 11, 13, true)]
    [InlineData(10, 12, 13, 14, false)]
    [InlineData(13, 14, 10, 12, false)]
    public void Overlaps(int s1, int e1, int s2, int e2, bool expected)
        => Assert.Equal(expected, ShowtimePolicy.Overlaps(TimeSpan.FromHours(s1), TimeSpan.FromHours(e1),
            TimeSpan.FromHours(s2), TimeSpan.FromHours(e2)));

    [Theory]
    [InlineData("2026-12-14", "2026-12-14")] // thứ Hai
    [InlineData("2026-12-17", "2026-12-14")] // thứ Năm
    [InlineData("2026-12-20", "2026-12-14")] // Chủ nhật
    public void WeekStartOf_ReturnsMonday(string date, string monday)
        => Assert.Equal(DateOnly.Parse(monday), ShowtimePolicy.WeekStartOf(DateOnly.Parse(date)));
}

public class TrailerUrlTests
{
    [Theory]
    [InlineData("https://www.youtube.com/watch?v=abc123", "https://www.youtube.com/embed/abc123")]
    [InlineData("https://youtu.be/abc123?t=5", "https://www.youtube.com/embed/abc123")]
    [InlineData("https://www.youtube.com/shorts/xyz/", "https://www.youtube.com/embed/xyz")]
    [InlineData("https://www.youtube.com/embed/abc123", "https://www.youtube.com/embed/abc123")]
    [InlineData("  https://m.youtube.com/watch?v=q1&list=x  ", "https://www.youtube.com/embed/q1")]
    public void ToEmbedUrl_ConvertsYoutubeLinks(string input, string expected)
        => Assert.Equal(expected, TrailerUrl.ToEmbedUrl(input));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not a url")]
    [InlineData("https://vimeo.com/123")]
    [InlineData("https://www.youtube.com/watch")]
    public void ToEmbedUrl_ReturnsNullForUnsupported(string? input) => Assert.Null(TrailerUrl.ToEmbedUrl(input));
}

public class OperationResultTests
{
    [Fact]
    public void GenericResult_ImplicitConversions()
    {
        OperationResult<int> ok = 5;
        OperationResult<int> fail = Errors.NotFound("x");
        Assert.True(ok.IsSuccess);
        Assert.Equal(5, ok.Value);
        Assert.False(fail.IsSuccess);
        Assert.Equal(ErrorType.NotFound, fail.Error!.Type);
        Assert.Equal(0, fail.Value);
    }

    [Fact]
    public void NonGenericResult()
    {
        Assert.True(OperationResult.Success().IsSuccess);
        OperationResult fail = Errors.Conflict("c", "code_x");
        Assert.False(fail.IsSuccess);
        Assert.Equal("code_x", fail.Error!.Code);
        Assert.False(OperationResult.Failure(Errors.Forbidden("f")).IsSuccess);
    }

    [Fact]
    public void ErrorFactories_SetTypeCodeAndDetails()
    {
        Assert.Equal((ErrorType.Validation, "validation_failed"), (Errors.Validation("v").Type, Errors.Validation("v").Code));
        Assert.Equal(ErrorType.Unauthorized, Errors.Unauthorized("u").Type);
        Assert.Equal(ErrorType.Forbidden, Errors.Forbidden("f").Type);
        Assert.Equal(ErrorType.Unavailable, Errors.Unavailable("x").Type);
        Assert.Equal("conflict", Errors.Conflict("c").Code);
        var field = Errors.Field("email", "Sai");
        Assert.Equal(["Sai"], field.Details!["email"]);
    }
}

public class PagingAndImageRulesTests
{
    [Theory]
    [InlineData(0, 0, 1, 1)]
    [InlineData(3, 10, 3, 10)]
    [InlineData(-1, 999, 1, 50)]
    public void Normalize(int page, int size, int expectedPage, int expectedSize)
        => Assert.Equal((expectedPage, expectedSize), Paging.Normalize(page, size));

    [Theory]
    [InlineData(0, 10, 0)]
    [InlineData(10, 10, 1)]
    [InlineData(11, 10, 2)]
    [InlineData(5, 0, 0)]
    public void TotalPages(int total, int size, int expected)
        => Assert.Equal(expected, new PagedResult<int>([], 1, size, total).TotalPages);

    [Fact]
    public void ImageRules_AcceptsNullAndValidImages()
    {
        Assert.Null(ImageRules.Check(null, "poster"));
        Assert.Null(ImageRules.Check(new FileUpload(Stream.Null, "a.PNG", "image/png", 100), "poster"));
    }

    [Theory]
    [InlineData("a.jpg", 0)]
    [InlineData("a.jpg", 5 * 1024 * 1024 + 1)]
    [InlineData("a.pdf", 100)]
    public void ImageRules_RejectsBadSizeOrExtension(string name, long length)
    {
        var error = ImageRules.Check(new FileUpload(Stream.Null, name, "x", length), "poster");
        Assert.NotNull(error);
        Assert.True(error!.Details!.ContainsKey("poster"));
    }
}
