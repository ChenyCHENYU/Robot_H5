const scriptTimeout = 10000;

/** 每种 SDK 按完整 URL 共享加载结果，失败的请求可重新发起。 */
export function createScriptLoader<T>(readExport: () => T | undefined) {
    const requests = new Map<string, Promise<T>>();

    return function loadScript(src: string): Promise<T> {
        const url = new URL(src, document.baseURI).href;
        const request = requests.get(url);
        if (request) return request;

        const script = document.createElement('script');
        let timer: ReturnType<typeof setTimeout>;
        const task = new Promise<T>((resolve, reject) => {
            script.src = url;
            script.onload = () => {
                try {
                    const sdk = readExport();
                    if (sdk === undefined) throw new Error(`脚本未提供预期接口：${url}`);
                    resolve(sdk);
                } catch (error) { reject(error); }
            };
            script.onerror = () => reject(new Error(`脚本加载失败：${url}`));
            timer = setTimeout(() => reject(new Error(`脚本加载超时：${url}`)), scriptTimeout);
            document.head.appendChild(script);
        }).catch(error => {
            script.remove();
            requests.delete(url);
            throw error;
        }).finally(() => {
            clearTimeout(timer);
            script.onload = null;
            script.onerror = null;
        });

        requests.set(url, task);
        return task;
    };
}
