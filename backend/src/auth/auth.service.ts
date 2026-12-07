import { ConflictException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { isPasswordWithinBcryptLimit } from '../common/constants/password-policy';
import { UserDocument } from '../users/schemas/user.schema';
import { UsersService } from '../users/users.service';
import { AuthResponseDto, toPublicUser } from './dto/auth-response.dto';
import { SignInDto } from './dto/sign-in.dto';
import { SignUpDto } from './dto/sign-up.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';

const DUPLICATE_KEY_ERROR_CODE = 11000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly saltRounds: number;
  private readonly tokenLifetimeSeconds: number;

  /** Used to keep sign-in timing similar for unknown emails. */
  private dummyHash?: string;

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    configService: ConfigService,
  ) {
    this.saltRounds = configService.get<number>('security.bcryptSaltRounds', 12);
    this.tokenLifetimeSeconds = configService.get<number>('jwt.expiresInSeconds', 3600);
  }

  async signUp(dto: SignUpDto): Promise<AuthResponseDto> {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, this.saltRounds);

    try {
      const user = await this.usersService.create({
        email: dto.email,
        name: dto.name,
        passwordHash,
      });
      this.logger.log(`Account created for user ${user.id}`);
      return this.buildAuthResponse(user);
    } catch (error) {
      // Two simultaneous sign-ups can pass the check above; the unique index
      // is the real guard, so translate its error into the same 409.
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException('An account with this email already exists.');
      }
      throw error;
    }
  }

  async signIn(dto: SignInDto): Promise<AuthResponseDto> {
    const user = await this.usersService.findByEmailWithPassword(dto.email);

    // bcrypt ignores everything after byte 72, so an over-long candidate could
    // match a stored password it only starts with. No stored password can be
    // that long (sign-up enforces the limit), so it is simply a wrong password.
    const passwordMatches =
      user && isPasswordWithinBcryptLimit(dto.password)
        ? await bcrypt.compare(dto.password, user.passwordHash)
        : await this.compareWithDummyHash(dto.password);

    if (!user || !passwordMatches) {
      // Deliberately vague: it must not reveal whether the email exists.
      // The email is not logged; the request id ties this line to the request.
      this.logger.warn('Rejected sign-in attempt');
      throw new UnauthorizedException('Invalid email or password.');
    }

    await this.usersService.recordSignIn(user.id);
    this.logger.log(`User ${user.id} signed in`);
    return this.buildAuthResponse(user);
  }

  /** Invalidates all outstanding tokens for the user. */
  async signOut(userId: string): Promise<void> {
    await this.usersService.revokeAllTokens(userId);
    this.logger.log(`User ${userId} signed out; tokens revoked`);
  }

  async getProfile(userId: string): Promise<AuthResponseDto['user']> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Session is no longer valid.');
    }
    return toPublicUser(user);
  }

  private buildAuthResponse(user: UserDocument): AuthResponseDto {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      ver: user.tokenVersion ?? 0,
    };

    return {
      accessToken: this.jwtService.sign(payload, { expiresIn: this.tokenLifetimeSeconds }),
      tokenType: 'Bearer',
      expiresIn: this.tokenLifetimeSeconds,
      user: toPublicUser(user),
    };
  }

  private async compareWithDummyHash(password: string): Promise<boolean> {
    if (!this.dummyHash) {
      this.dummyHash = await bcrypt.hash('timing-equaliser-not-a-real-password', this.saltRounds);
    }
    await bcrypt.compare(password, this.dummyHash);
    return false;
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: number }).code === DUPLICATE_KEY_ERROR_CODE
    );
  }
}
