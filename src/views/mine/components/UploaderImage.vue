<template>
    <VanUploader :max-size="700 * 1024" :max-count="1" :before-read="beforeRead" :after-read="handleAfterRead" accept="image/jpeg,image/png" :disabled="uploading" @oversize="showFailToast('图片不能超过700KB')">
        <slot />
    </VanUploader>
</template>
<script setup lang="ts">
    import { type UploaderFileListItem, showFailToast } from 'vant';
    import { useFileUpload, compressImage } from '@robot-h5/core';
    defineOptions({ name: 'UploaderImage' });
    const { upload, uploading, error, abort } = useFileUpload({ maxRetries: 0 });
    let disposed = false;
    onBeforeUnmount(() => {
        disposed = true;
        abort();
    });
    const emit = defineEmits<{ uploaded: [url: string] }>();
    function beforeRead(file: File | File[]) {
        return (Array.isArray(file) ? file : [file]).every(item => ['image/jpeg', 'image/png'].includes(item.type)) || (showFailToast('请选择 JPG 或 PNG 图片'), false);
    }
    async function uploadImage(file: File) {
        const result = await upload(file);
        if (disposed) return;
        if (error.value) throw error.value;
        if (typeof result?.url !== 'string' || !result.url.trim()) {
            showFailToast('未收到图片地址，头像或封面未更新');
            return;
        }
        emit('uploaded', result.url.trim());
    }
    async function handleAfterRead(value: UploaderFileListItem | UploaderFileListItem[]) {
        const item = Array.isArray(value) ? value[0] : value;
        if (!item?.file) return;
        try {
            if (String(import.meta.env.VITE_USE_MOCK) === 'true') {
                const image = await compressImage(item.file, { maxSize: 200, quality: 0.8 });
                const url = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result));
                    reader.onerror = () => reject(reader.error);
                    reader.readAsDataURL(image);
                });
                if (!disposed) emit('uploaded', url);
            } else await uploadImage(item.file);
        } catch { if (!disposed) showFailToast('图片上传失败，请重试'); }
    }
</script>
