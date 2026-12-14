using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using CineX.Application.Common;

namespace CineX.Infrastructure.Email;

public sealed class SmtpOptions
{
    public const string SectionName = "SmtpSettings";

    public string? Server { get; set; }
    public int Port { get; set; } = 587;
    public string? Username { get; set; }
    public string? Password { get; set; }
    public string? SenderEmail { get; set; }
    public string? SenderName { get; set; }
    public bool EnableSsl { get; set; } = true;

    public bool IsConfigured => !string.IsNullOrWhiteSpace(Server) && !string.IsNullOrWhiteSpace(SenderEmail);
}

public sealed class SmtpEmailSender(IOptions<SmtpOptions> options, ILogger<SmtpEmailSender> logger) : IEmailSender
{
    private readonly SmtpOptions _options = options.Value;

    public async Task<bool> SendAsync(string to, string subject, string htmlBody, CancellationToken cancellationToken)
    {
        if (!_options.IsConfigured || string.IsNullOrWhiteSpace(to))
        {
            logger.LogInformation("Bỏ qua email \"{Subject}\": SMTP chưa được cấu hình.", subject);
            return false;
        }

        try
        {
            using var client = new SmtpClient(_options.Server, _options.Port) { EnableSsl = _options.EnableSsl };
            if (!string.IsNullOrWhiteSpace(_options.Username))
                client.Credentials = new NetworkCredential(_options.Username, _options.Password);

            using var message = new MailMessage
            {
                From = new MailAddress(_options.SenderEmail!, _options.SenderName),
                Subject = subject,
                Body = htmlBody,
                IsBodyHtml = true,
            };
            message.To.Add(to);
            await client.SendMailAsync(message, cancellationToken);
            return true;
        }
        catch (Exception ex) when (ex is SmtpException or InvalidOperationException or FormatException)
        {
            logger.LogWarning(ex, "Gửi email \"{Subject}\" thất bại.", subject);
            return false;
        }
    }
}
