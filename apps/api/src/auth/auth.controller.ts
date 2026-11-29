import {
  Controller,
  ForbiddenException,
  Get,
  Body,
  Headers,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { SupabaseAuthService } from "./supabase-auth.service";

@Controller("auth")
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(private readonly supabaseAuth: SupabaseAuthService) {}

  @Get("session")
  getSession() {
    return {
      authenticated: false,
      user: null,
    };
  }

  @Post("signup")
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async signup(
    @Body("email") email: string,
    @Body("password") password: string,
    @Body("name") name?: string,
  ) {
    return this.supabaseAuth.signUp(email, password, name);
  }

  @Post("signin")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async signin(
    @Body("email") email: string,
    @Body("password") password: string,
  ) {
    return this.supabaseAuth.signIn(email, password);
  }

  @Post("session/bootstrap")
  async bootstrap(@Headers("authorization") authorization: string) {
    if (typeof authorization !== "string" || !authorization.startsWith("Bearer ")) {
      throw new ForbiddenException("Bearer authentication session required");
    }
    return this.supabaseAuth.bootstrap(authorization.slice("Bearer ".length).trim());
  }
}
