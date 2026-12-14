using CineX.Application.Common;
using CineX.Application.Discounts.Dtos;

namespace CineX.Application.Discounts.Interfaces;

public interface IDiscountService
{
    Task<IReadOnlyList<DiscountDto>> GetAllAsync(CancellationToken cancellationToken);
    Task<OperationResult<DiscountDto>> CreateAsync(DiscountUpsertRequest request, CancellationToken cancellationToken);
    Task<OperationResult<DiscountDto>> UpdateAsync(int id, DiscountUpsertRequest request, CancellationToken cancellationToken);
    Task<OperationResult> DeleteAsync(int id, CancellationToken cancellationToken);
    /// <summary>Kiểm tra mã giảm giá còn hiệu lực hôm nay.</summary>
    Task<OperationResult<DiscountCheckDto>> CheckAsync(string code, CancellationToken cancellationToken);
    /// <summary>Các mã khách đang dùng được (còn hiệu lực hôm nay), giảm nhiều nhất đứng đầu.</summary>
    Task<IReadOnlyList<DiscountCheckDto>> GetAvailableAsync(CancellationToken cancellationToken);
}
