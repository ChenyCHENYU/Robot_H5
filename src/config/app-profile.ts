export interface AppProfile {
    readonly id: 'demo' | 'standalone' | 'integrated';
    readonly mode: 'standalone' | 'integrated';
    readonly auth: 'local' | 'host';
    readonly permissions: 'demo' | 'required';
    readonly home: string;
    readonly tabs: readonly string[];
    readonly account: boolean;
    readonly demos: boolean;
}

export const appProfile = __APP_PROFILE__;
