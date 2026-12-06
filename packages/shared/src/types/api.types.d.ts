export interface PaginatedResponse<T> {
    data: T[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
export interface ApiResponse<T> {
    data: T;
    message?: string;
}
export interface ApiError {
    statusCode: number;
    message: string | string[];
    error: string;
}
export interface JwtPayload {
    sub: string;
    email: string;
    fullName: string;
    clinicId: string;
    roles: string[];
    iat?: number;
    exp?: number;
}
export interface AuthTokens {
    accessToken: string;
    expiresIn: number;
}
//# sourceMappingURL=api.types.d.ts.map