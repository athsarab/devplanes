import { Module } from "@nestjs/common";
import { ThrottlerModule } from "@nestjs/throttler";
import { AuthController } from "./auth.controller";
import { SupabaseAuthService } from "./supabase-auth.service";
import { DevScopeSessionGuard } from "./devscope-session.guard";

@Module({
  imports: [
    ThrottlerModule.forRoot([{ name: "default", ttl: 60_000, limit: 120 }]),
  ],
  controllers: [AuthController],
  providers: [SupabaseAuthService, DevScopeSessionGuard],
  exports: [SupabaseAuthService, DevScopeSessionGuard],
})
export class AuthModule {}
