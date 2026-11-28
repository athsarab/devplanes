import {
  Controller,
  ForbiddenException,
  Get,
  Body,
  Headers,
  Post,
} from "@nestjs/common";
import { SupabaseAuthService } from "./supabase-auth.service";

@Controller("auth")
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
  async signup(
    @Body("email") email: string,
    @Body("password") password: string,
    @Body("name") name?: string,
  ) {
    return this.supabaseAuth.signUp(email, password, name);
  }

  @Post("signin")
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
