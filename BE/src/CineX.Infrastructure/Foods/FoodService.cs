using Microsoft.EntityFrameworkCore;
using CineX.Application.Common;
using CineX.Application.Foods.Dtos;
using CineX.Application.Foods.Interfaces;
using CineX.Domain.Entities;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Foods;

public sealed class FoodService(CinemaDbContext db, IFileStorage storage) : IFoodService
{
    private static readonly string[] Statuses = ["Active", "Inactive"];

    public async Task<IReadOnlyList<FoodDto>> GetMenuAsync(CancellationToken cancellationToken)
        => await db.FoodAndDrinks.AsNoTracking().Where(f => f.Status == "Active").OrderBy(f => f.Price)
            .Select(f => new FoodDto(f.Id, f.Name, f.Price, f.Image, f.Quantity, f.Status)).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<FoodDto>> GetAllAsync(CancellationToken cancellationToken)
        => await db.FoodAndDrinks.AsNoTracking().OrderBy(f => f.Name)
            .Select(f => new FoodDto(f.Id, f.Name, f.Price, f.Image, f.Quantity, f.Status)).ToListAsync(cancellationToken);

    public async Task<OperationResult<FoodDto>> CreateAsync(FoodUpsertRequest request, FileUpload? image, CancellationToken cancellationToken)
    {
        var error = Validate(request, image);
        if (error is not null) return error;
        var food = new FoodAndDrink();
        Apply(food, request);
        if (image is not null) food.Image = await storage.SaveImageAsync(image, cancellationToken);
        db.FoodAndDrinks.Add(food);
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(food);
    }

    public async Task<OperationResult<FoodDto>> UpdateAsync(int id, FoodUpsertRequest request, FileUpload? image, CancellationToken cancellationToken)
    {
        var food = await db.FoodAndDrinks.FirstOrDefaultAsync(f => f.Id == id, cancellationToken);
        if (food is null) return Errors.NotFound("Không tìm thấy món.");
        var error = Validate(request, image);
        if (error is not null) return error;
        Apply(food, request);
        string? old = null;
        if (image is not null)
        {
            old = food.Image;
            food.Image = await storage.SaveImageAsync(image, cancellationToken);
        }
        await db.SaveChangesAsync(cancellationToken);
        if (old is not null && !await db.FoodAndDrinks.AnyAsync(f => f.Image == old, cancellationToken)) storage.DeleteImage(old);
        return ToDto(food);
    }

    public async Task<OperationResult> DeleteAsync(int id, CancellationToken cancellationToken)
    {
        var food = await db.FoodAndDrinks.FirstOrDefaultAsync(f => f.Id == id, cancellationToken);
        if (food is null) return Errors.NotFound("Không tìm thấy món.");
        if (await db.BookingItems.AnyAsync(i => i.FoodAndDrinksId == id, cancellationToken))
            return Errors.Conflict("Món đã có trong đơn đặt vé. Hãy chuyển sang ngừng bán thay vì xoá.", "food_in_use");
        db.FoodAndDrinks.Remove(food);
        await db.SaveChangesAsync(cancellationToken);
        storage.DeleteImage(food.Image);
        return OperationResult.Success();
    }

    private static OperationError? Validate(FoodUpsertRequest request, FileUpload? image)
    {
        if (!Statuses.Contains(request.Status)) return Errors.Field("status", "Trạng thái không hợp lệ.");
        // Hết hàng thì không được mở bán: chỉ cho "đang bán" khi tồn kho từ 1 trở lên.
        if (request.Status == "Active" && request.Stock < 1)
            return Errors.Field("status", "Món đã hết hàng, hãy nhập tồn kho trước khi mở bán.");
        return ImageRules.Check(image, "image");
    }

    private static void Apply(FoodAndDrink food, FoodUpsertRequest request)
    {
        food.Name = request.Name.Trim();
        food.Price = request.Price;
        food.Quantity = request.Stock;
        food.Status = request.Status;
    }

    private static FoodDto ToDto(FoodAndDrink f) => new(f.Id, f.Name, f.Price, f.Image, f.Quantity, f.Status);
}
