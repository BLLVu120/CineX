using CineX.Application.Common;
using CineX.Application.Foods.Dtos;

namespace CineX.Application.Foods.Interfaces;

public interface IFoodService
{
    /// <summary>Thực đơn đang bán cho khách.</summary>
    Task<IReadOnlyList<FoodDto>> GetMenuAsync(CancellationToken cancellationToken);
    Task<IReadOnlyList<FoodDto>> GetAllAsync(CancellationToken cancellationToken);
    Task<OperationResult<FoodDto>> CreateAsync(FoodUpsertRequest request, FileUpload? image, CancellationToken cancellationToken);
    Task<OperationResult<FoodDto>> UpdateAsync(int id, FoodUpsertRequest request, FileUpload? image, CancellationToken cancellationToken);
    Task<OperationResult> DeleteAsync(int id, CancellationToken cancellationToken);
}
