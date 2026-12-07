import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { AuthResponseDto, PublicUserDto } from './dto/auth-response.dto';
import { SignInDto } from './dto/sign-in.dto';
import { SignUpDto } from './dto/sign-up.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

const ONE_MINUTE = 60_000;

@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('sign-up')
  @HttpCode(HttpStatus.CREATED)
  // Credential endpoints get a tighter limit than the global one.
  @Throttle({ default: { limit: 15, ttl: ONE_MINUTE } })
  @ApiOperation({ summary: 'Create an account and return an access token' })
  @ApiCreatedResponse({ type: AuthResponseDto })
  @ApiBadRequestResponse({ description: 'A field failed validation; message lists every problem.' })
  @ApiConflictResponse({ description: 'The email is already registered.' })
  @ApiTooManyRequestsResponse({ description: 'Too many attempts; try again later.' })
  signUp(@Body() dto: SignUpDto): Promise<AuthResponseDto> {
    return this.authService.signUp(dto);
  }

  @Post('sign-in')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: ONE_MINUTE } })
  @ApiOperation({ summary: 'Exchange email and password for an access token' })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiBadRequestResponse({ description: 'Email is malformed or password is missing.' })
  @ApiUnauthorizedResponse({ description: 'Email or password is incorrect.' })
  @ApiTooManyRequestsResponse({ description: 'Too many attempts; try again later.' })
  signIn(@Body() dto: SignInDto): Promise<AuthResponseDto> {
    return this.authService.signIn(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Protected endpoint: the signed-in user' })
  @ApiOkResponse({ type: PublicUserDto })
  @ApiUnauthorizedResponse({ description: 'Missing, expired or revoked token.' })
  me(@CurrentUser() user: AuthenticatedUser | undefined): Promise<PublicUserDto> {
    if (!user) {
      throw new UnauthorizedException();
    }
    return this.authService.getProfile(user.id);
  }

  @Post('sign-out')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Revoke every token issued to the current user' })
  @ApiUnauthorizedResponse({ description: 'Missing, expired or revoked token.' })
  async signOut(@CurrentUser() user: AuthenticatedUser | undefined): Promise<void> {
    if (!user) {
      throw new UnauthorizedException();
    }
    await this.authService.signOut(user.id);
  }
}
