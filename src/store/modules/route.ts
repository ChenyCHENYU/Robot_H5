import { acceptHMRUpdate, defineStore } from 'pinia';
import { store } from '@/store';

export const useRouteStore = defineStore('app-route-store', {
    state: () => ({
        keepAliveComponents: [] as string[],
    }),
    actions: {
        setKeepAliveComponents(compNames: string[]) {
            this.keepAliveComponents = compNames;
        },
    },
});

if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useRouteStore, import.meta.hot));
}

// Need to be used outside the setup
export function useRouteStoreWidthOut() {
    return useRouteStore(store);
}
