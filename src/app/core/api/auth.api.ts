import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthResponse, ProviderCredential } from '../models/auth.model';
import { Language } from '../models/language.model';

export interface AuthApi {
  updateUsername(username: string): Observable<AuthResponse>;
  anonymous(language: Language): Observable<AuthResponse>;
  me(): Observable<AuthResponse | null>;
  attach(credential: ProviderCredential): Observable<AuthResponse>;
  /** Opens the account that already owns this provider identity, replacing the current session. */
  signIn(credential: ProviderCredential): Observable<AuthResponse>;
}
export const AUTH_API = new InjectionToken<AuthApi>('AUTH_API');
