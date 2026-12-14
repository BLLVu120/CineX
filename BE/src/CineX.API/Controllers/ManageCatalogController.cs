using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using CineX.Application.Discounts.Dtos;
using CineX.Application.Discounts.Interfaces;
using CineX.Application.Foods.Dtos;
using CineX.Application.Foods.Interfaces;
using CineX.Domain.Common;

namespace CineX.API.Controllers;

/// <summary>Đồ ăn và mã giảm giá (chủ rạp, quản trị viên).</summary>
[Route("api/manage")]
[Authorize(Roles = SystemRoles.Management)]
public sealed class ManageCatalogController(IFoodService foods, IDiscountService discounts) : ApiControllerBase
{
    [HttpGet("foods")]
    public async Task<IActionResult> Foods(CancellationToken cancellationToken)
        => Ok(await foods.GetAllAsync(cancellationToken));

    [HttpPost("foods")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> CreateFood([FromForm] FoodUpsertRequest request, IFormFile? image, CancellationToken cancellationToken)
        => FromResult(await foods.CreateAsync(request, ToUpload(image), cancellationToken), v => StatusCode(StatusCodes.Status201Created, v));

    [HttpPut("foods/{id:int}")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> UpdateFood(int id, [FromForm] FoodUpsertRequest request, IFormFile? image, CancellationToken cancellationToken)
        => FromResult(await foods.UpdateAsync(id, request, ToUpload(image), cancellationToken));

    [HttpDelete("foods/{id:int}")]
    public async Task<IActionResult> DeleteFood(int id, CancellationToken cancellationToken)
        => FromResult(await foods.DeleteAsync(id, cancellationToken));

    [HttpGet("discounts")]
    public async Task<IActionResult> Discounts(CancellationToken cancellationToken)
        => Ok(await discounts.GetAllAsync(cancellationToken));

    [HttpPost("discounts")]
    public async Task<IActionResult> CreateDiscount(DiscountUpsertRequest request, CancellationToken cancellationToken)
        => FromResult(await discounts.CreateAsync(request, cancellationToken), v => StatusCode(StatusCodes.Status201Created, v));

    [HttpPut("discounts/{id:int}")]
    public async Task<IActionResult> UpdateDiscount(int id, DiscountUpsertRequest request, CancellationToken cancellationToken)
        => FromResult(await discounts.UpdateAsync(id, request, cancellationToken));

    [HttpDelete("discounts/{id:int}")]
    public async Task<IActionResult> DeleteDiscount(int id, CancellationToken cancellationToken)
        => FromResult(await discounts.DeleteAsync(id, cancellationToken));
}
