using Microsoft.EntityFrameworkCore;
using CineX.Application.Common;
using CineX.Application.Discounts.Dtos;
using CineX.Application.Discounts.Interfaces;
using CineX.Domain.Entities;
using CineX.Infrastructure.Common;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Discounts;

public sealed class DiscountService(CinemaDbContext db) : IDiscountService
{
    public async Task<IReadOnlyList<DiscountDto>> GetAllAsync(CancellationToken cancellationToken)
    {
        var rows = await db.Discounts.AsNoTracking().OrderByDescending(d => d.EndDate)
            .Select(d => new { Discount = d, Usage = d.Payments.Count }).ToListAsync(cancellationToken);
        return rows.Select(r => ToDto(r.Discount, r.Usage)).ToList();
    }

    public async Task<OperationResult<DiscountDto>> CreateAsync(DiscountUpsertRequest request, CancellationToken cancellationToken)
    {
        var error = await ValidateAsync(request, null, cancellationToken);
        if (error is not null) return error;
        if (request.StartDate < DateOnly.FromDateTime(DateTime.Today))
            return Errors.Field("startDate", "Ngày bắt đầu không được ở quá khứ.");

        var discount = new Discount();
        Apply(discount, request);
        db.Discounts.Add(discount);
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(discount, 0);
    }

    public async Task<OperationResult<DiscountDto>> UpdateAsync(int id, DiscountUpsertRequest request, CancellationToken cancellationToken)
    {
        var discount = await db.Discounts.FirstOrDefaultAsync(d => d.Id == id, cancellationToken);
        if (discount is null) return Errors.NotFound("Không tìm thấy mã giảm giá.");
        var error = await ValidateAsync(request, id, cancellationToken);
        if (error is not null) return error;
        if (request.EndDate < DateOnly.FromDateTime(DateTime.Today))
            return Errors.Field("endDate", "Ngày kết thúc không được ở quá khứ.");

        Apply(discount, request);
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(discount, await db.Payments.CountAsync(p => p.DiscountId == id, cancellationToken));
    }

    public async Task<OperationResult> DeleteAsync(int id, CancellationToken cancellationToken)
    {
        var discount = await db.Discounts.FirstOrDefaultAsync(d => d.Id == id, cancellationToken);
        if (discount is null) return Errors.NotFound("Không tìm thấy mã giảm giá.");
        if (await db.Payments.AnyAsync(p => p.DiscountId == id, cancellationToken))
            return Errors.Conflict("Mã đã được sử dụng trong đơn hàng nên không thể xoá. Hãy rút ngắn ngày kết thúc.", "discount_in_use");
        db.Discounts.Remove(discount);
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult<DiscountCheckDto>> CheckAsync(string code, CancellationToken cancellationToken)
    {
        var discount = await FindValidAsync(db, code, cancellationToken);
        return discount is null
            ? Errors.NotFound("Mã giảm giá không tồn tại hoặc đã hết hạn.", "discount_invalid")
            : new DiscountCheckDto(discount.Code!, discount.DiscountValue ?? 0, discount.EndDate.ToDateOnly());
    }

    public async Task<IReadOnlyList<DiscountCheckDto>> GetAvailableAsync(CancellationToken cancellationToken)
    {
        var today = DateTime.Today;
        var rows = await db.Discounts.AsNoTracking()
            .Where(d => d.Code != null && d.StartDate <= today && d.EndDate >= today)
            .OrderByDescending(d => d.DiscountValue).ThenBy(d => d.EndDate)
            .Select(d => new { d.Code, d.DiscountValue, d.EndDate })
            .ToListAsync(cancellationToken);
        return rows.Select(d => new DiscountCheckDto(d.Code!, d.DiscountValue ?? 0, d.EndDate.ToDateOnly())).ToList();
    }

    /// <summary>Mã còn hiệu lực hôm nay (không phân biệt hoa thường).</summary>
    internal static Task<Discount?> FindValidAsync(CinemaDbContext db, string code, CancellationToken cancellationToken)
    {
        var normalized = code.Trim().ToUpperInvariant();
        var today = DateTime.Today;
        return db.Discounts.AsNoTracking().FirstOrDefaultAsync(d => d.Code != null && d.Code.ToUpper() == normalized
            && d.StartDate <= today && d.EndDate >= today, cancellationToken);
    }

    private async Task<OperationError?> ValidateAsync(DiscountUpsertRequest request, int? id, CancellationToken cancellationToken)
    {
        if (request.EndDate < request.StartDate) return Errors.Field("endDate", "Ngày kết thúc phải sau ngày bắt đầu.");
        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Discounts.AnyAsync(d => d.Code != null && d.Code.ToUpper() == code && d.Id != id, cancellationToken))
            return Errors.Field("code", "Mã giảm giá đã tồn tại.");
        return null;
    }

    private static void Apply(Discount discount, DiscountUpsertRequest request)
    {
        discount.Code = request.Code.Trim().ToUpperInvariant();
        discount.DiscountValue = request.Percent;
        discount.StartDate = request.StartDate!.Value.ToDateTime();
        discount.EndDate = request.EndDate!.Value.ToDateTime();
    }

    private static DiscountDto ToDto(Discount d, int usage)
    {
        var today = DateTime.Today;
        var state = d.EndDate < today ? DiscountStates.Expired
            : d.StartDate > today ? DiscountStates.Upcoming
            : DiscountStates.Active;
        return new DiscountDto(d.Id, d.Code, d.DiscountValue ?? 0, d.StartDate.ToDateOnly(), d.EndDate.ToDateOnly(), state, usage);
    }
}
