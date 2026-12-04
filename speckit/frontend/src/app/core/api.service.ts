import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { I18nService } from './i18n.service';

/** Einheitliches Fehlerformat des Backends (contracts/rest-api.md). */
export interface ApiErrorBody {
	status: number;
	message: string;
	fields: Record<string, string>;
}

export type QueryValue = string | number | boolean | null | undefined;

/** Abfrageparameter; Listen werden als Wiederholung des Namens gesendet (z. B. categoryId=1&categoryId=2). */
export type QueryParams = Record<string, QueryValue | readonly QueryValue[]>;

/** Zentrale Schnittstelle zum Backend unter /api. Token und Sprache setzt der auth.interceptor. */
@Injectable({ providedIn: 'root' })
export class ApiService {
	private readonly http = inject(HttpClient);
	private readonly i18n = inject(I18nService);
	private readonly base = '/api';

	get<T>(path: string, params?: QueryParams): Observable<T> {
		return this.http.get<T>(this.url(path), { params: toHttpParams(params) });
	}

	post<T>(path: string, body: unknown = null): Observable<T> {
		return this.http.post<T>(this.url(path), body);
	}

	put<T>(path: string, body: unknown): Observable<T> {
		return this.http.put<T>(this.url(path), body);
	}

	patch<T>(path: string, body: unknown): Observable<T> {
		return this.http.patch<T>(this.url(path), body);
	}

	delete<T>(path: string, params?: QueryParams): Observable<T> {
		return this.http.delete<T>(this.url(path), { params: toHttpParams(params) });
	}

	/** Mehrteilige Anfrage (Dateien), z. B. Bilder-Upload. */
	upload<T>(path: string, form: FormData): Observable<T> {
		return this.http.post<T>(this.url(path), form);
	}

	/**
	 * Binärdaten mit Token (z. B. Rezeptbilder). <img src> kann keinen Authorization-Header senden,
	 * darum werden Bilder als Blob geladen und über eine Objekt-URL angezeigt.
	 */
	blob(path: string): Observable<Blob> {
		return this.http.get(this.url(path), { responseType: 'blob' });
	}

	/**
	 * Verständlicher Fehlertext für Anzeigen und Meldungen. Nutzt die (bereits übersetzte) Meldung
	 * des Servers, sonst eine lokale Standardmeldung; ohne Verbindung eine klare Hinweismeldung.
	 */
	errorMessage(error: unknown): string {
		if (error instanceof HttpErrorResponse) {
			if (error.status === 0) {
				return this.i18n.t('error.network');
			}
			const body = error.error as Partial<ApiErrorBody> | null;
			if (body && typeof body.message === 'string' && body.message.length > 0) {
				return body.message;
			}
			if (error.status === 401) {
				return this.i18n.t('error.unauthorized');
			}
		}
		return this.i18n.t('error.generic');
	}

	/** Feldmeldungen (Feldname → Text) für Formulare; leer, wenn der Fehler kein Feld betrifft. */
	fieldErrors(error: unknown): Record<string, string> {
		if (error instanceof HttpErrorResponse) {
			const body = error.error as Partial<ApiErrorBody> | null;
			return body?.fields ?? {};
		}
		return {};
	}

	private url(path: string): string {
		return `${this.base}/${path.replace(/^\/+/, '')}`;
	}
}

function toHttpParams(params?: QueryParams): HttpParams {
	let result = new HttpParams();
	if (!params) {
		return result;
	}
	for (const [name, value] of Object.entries(params)) {
		const values: readonly QueryValue[] = Array.isArray(value) ? value : [value as QueryValue];
		for (const item of values) {
			if (item !== null && item !== undefined && item !== '') {
				result = result.append(name, String(item));
			}
		}
	}
	return result;
}
