/** Claims we put in the access token. `sub` is the user id. */
export interface JwtPayload {
  sub: string;
  email: string;
  /** Token version at issue time; compared against the user on every request. */
  ver: number;
}
