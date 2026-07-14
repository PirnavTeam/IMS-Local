using IMSBackend.Data;
using Microsoft.EntityFrameworkCore;

namespace IMSBackend.Services.Authentication
{
    public class RefreshTokenCleanupService : BackgroundService
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<RefreshTokenCleanupService> _logger;

        public RefreshTokenCleanupService(
            IServiceScopeFactory scopeFactory,
            ILogger<RefreshTokenCleanupService> logger)
        {
            _scopeFactory = scopeFactory;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("Refresh Token Cleanup Service Started.");

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    using var scope = _scopeFactory.CreateScope();

                    var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();

                    var expiredTokens = await context.RefreshTokens
                        .Where(x =>
                            x.ExpiresAt < DateTime.UtcNow ||
                            x.RevokedAt != null)
                        .ToListAsync(stoppingToken);

                    if (expiredTokens.Any())
                    {
                        context.RefreshTokens.RemoveRange(expiredTokens);

                        await context.SaveChangesAsync(stoppingToken);

                        _logger.LogInformation(
                            "{Count} expired refresh tokens deleted.",
                            expiredTokens.Count);
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError(
                        ex,
                        "Error while cleaning refresh tokens.");
                }

                await Task.Delay(
    TimeSpan.FromHours(1),
    stoppingToken);
            }
        }
    }
}