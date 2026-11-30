<template>
    <VanForm
        ref="formRef"
        class="c-form"
        :show-error="showError"
        :scroll-to-error="scrollToError"
        @submit="emit('submit', getValues())"
        @failed="showToast({ message: '请检查表单填写', position: 'top' })"
    >
        <VanField
            v-for="field in visibleFields" :key="field.key"
            v-bind="fieldProps(field)"
            @click="openPicker(field)"
        >
            <template v-if="field.prefixIcon" #left-icon>
                <i :class="[field.prefixIcon, 'c-form__prefix-icon']" />
            </template>
            <template v-if="field.extra" #extra>
                <span class="c-form__extra">{{ field.extra }}</span>
            </template>
            <template v-if="usesChoiceControl(field.type) || field.type === 'select'" #input>
                <VanSwitch
                    v-if="field.type === 'switch'" :model-value="values[field.key]" size="22"
                    :disabled="field.disabled || field.readonly"
                    @update:model-value="value => setValue(field.key, value)"
                />
                <VanCheckboxGroup
                    v-else-if="field.type === 'checkbox'" :model-value="values[field.key]" direction="horizontal"
                    :disabled="field.disabled || field.readonly"
                    @update:model-value="value => setValue(field.key, value)"
                >
                    <VanCheckbox
                        v-for="option in field.options" :key="option.value" :name="option.value"
                        shape="square" class="c-form__checkbox"
                    >
                        {{ option.text }}
                    </VanCheckbox>
                </VanCheckboxGroup>
                <VanRadioGroup
                    v-else-if="field.type === 'radio'" :model-value="values[field.key]" direction="horizontal"
                    :disabled="field.disabled || field.readonly"
                    @update:model-value="value => setValue(field.key, value)"
                >
                    <VanRadio
                        v-for="option in field.options" :key="option.value" :name="option.value"
                        class="c-form__radio"
                    >
                        {{ option.text }}
                    </VanRadio>
                </VanRadioGroup>
                <span v-else :class="{ 'c-form__placeholder': !optionText(field) }">
                    {{ optionText(field) || field.placeholder || `请选择${field.label}` }}
                </span>
            </template>
        </VanField>

        <VanPopup
            :show="!!activePicker" position="bottom" round
            :style="{ paddingBottom: 'env(safe-area-inset-bottom)' }"
            @update:show="show => { if (!show) activePicker = undefined; }"
        >
            <VanPicker
                v-if="activePicker" v-model="pickerValues" :title="activePicker.label"
                :columns="activePicker.options ?? []"
                @confirm="onPickerConfirm" @cancel="activePicker = undefined"
            />
        </VanPopup>

        <div v-if="showActions" class="c-form__actions">
            <VanButton v-if="resetText" class="c-form__btn c-form__btn--reset" block plain @click="resetFields">
                {{ resetText }}
            </VanButton>
            <VanButton
                class="c-form__btn c-form__btn--submit" type="primary" block native-type="submit"
                :loading="loading" :loading-text="submitText"
            >
                {{ submitText }}
            </VanButton>
        </div>
    </VanForm>
</template>

<script setup lang="ts">
    import './index.scss';
    import { showToast, type FieldRule, type FieldType, type FieldValidateError, type FormInstance, type PickerConfirmEventParams } from 'vant';
    import type { CFormInstance, FormField, FormFieldType, FormValues } from '#/Form/type';

    defineOptions({ name: 'C_Form' });

    const props = withDefaults(defineProps<{
        fields: FormField[];
        submitText?: string;
        resetText?: string;
        loading?: boolean;
        showActions?: boolean;
        labelWidth?: string;
        inputAlign?: 'left' | 'center' | 'right';
        showError?: boolean;
        scrollToError?: boolean;
    }>(), {
        submitText: '提 交',
        resetText: '',
        loading: false,
        showActions: true,
        labelWidth: '6em',
        inputAlign: 'right',
        showError: false,
        scrollToError: true,
    });
    const values = defineModel<FormValues>('values', { default: () => ({}) });
    const emit = defineEmits<{ submit: [values: FormValues]; reset: [] }>();
    const formRef = ref<FormInstance>();
    const visibleFields = computed(() => props.fields.filter(({ visible }) =>
        typeof visible === 'function' ? visible(values.value) : visible !== false,
    ));

    function setValue(key: string, value: unknown) {
        values.value = { ...values.value, [key]: value };
    }

    function usesChoiceControl(type?: FormFieldType): type is 'checkbox' | 'radio' | 'switch' {
        return type === 'checkbox' || type === 'radio' || type === 'switch';
    }

    function inputProps(field: FormField) {
        if (usesChoiceControl(field.type)) return { center: field.type === 'switch' };
        const modelValue = values.value[field.key];
        if (field.type === 'select') {
            return { modelValue, readonly: true, isLink: true, center: true, inputAlign: props.inputAlign };
        }
        const type: FieldType = field.type ?? 'text';
        const textarea = type === 'textarea';
        return {
            modelValue,
            'onUpdate:modelValue': (value: unknown) => setValue(field.key, value),
            type,
            center: !textarea,
            placeholder: field.placeholder || `请输入${field.label}`,
            inputAlign: textarea ? undefined : props.inputAlign,
            maxlength: field.maxlength,
            showWordLimit: field.showWordLimit,
            rows: textarea ? field.rows || 3 : undefined,
            autosize: textarea,
            clearable: !textarea,
        };
    }

    function fieldProps(field: FormField) {
        return {
            name: field.key,
            label: field.label,
            labelWidth: props.labelWidth,
            class: ['c-form__field', field.type === 'textarea' && 'c-form__field--textarea', field.fieldClass],
            rules: rulesFor(field),
            disabled: field.disabled,
            readonly: field.readonly,
            ...inputProps(field),
        };
    }

    function rulesFor(field: FormField): FieldRule[] {
        const rules: FieldRule[] = [];
        if (field.required) rules.push({ required: true, message: requiredMessage(field), trigger: 'onBlur' });
        for (const rule of field.rules ?? []) {
            const { validator, min, max, ...settings } = rule;
            const trigger = settings.trigger ?? 'onBlur';
            rules.push({ ...settings, trigger, validator: validator && (value => validator(value, rule)) });
            if (min === undefined && max === undefined) continue;
            rules.push({
                trigger,
                validateEmpty: false,
                message: settings.message ?? `${field.label}超出允许范围`,
                validator(value) {
                    const measured = ruleMeasure(value, field.type);
                    return Number.isFinite(measured) && measured >= (min ?? -Infinity) && measured <= (max ?? Infinity);
                },
            });
        }
        return rules;
    }

    function requiredMessage(field: FormField): string {
        if (!field.placeholder) return `${field.label}不能为空`;
        const action = field.type === 'select' ? '选择' : '输入';
        return `请${action}${field.label}`;
    }

    function ruleMeasure(value: unknown, type?: FormFieldType): number {
        if (typeof value === 'number') return value;
        if (type === 'number' || type === 'digit') return Number(value);
        if (typeof value === 'string' || Array.isArray(value)) return value.length;
        return NaN;
    }

    const activePicker = ref<FormField>();
    const pickerValues = ref<(string | number)[]>([]);

    function optionText(field: FormField): string {
        const value = values.value[field.key];
        return field.options?.find(option => option.value === value)?.text ?? String(value ?? '');
    }

    function openPicker(field: FormField) {
        if (field.type !== 'select' || field.disabled || field.readonly) return;
        const selected = field.options?.find(option => option.value === values.value[field.key]);
        pickerValues.value = selected ? [selected.value] : [];
        activePicker.value = field;
    }

    function onPickerConfirm({ selectedOptions }: PickerConfirmEventParams) {
        const selected = selectedOptions[0];
        if (activePicker.value && selected?.value !== undefined) setValue(activePicker.value.key, selected.value);
        activePicker.value = undefined;
    }

    async function validate() {
        try { await formRef.value?.validate(); }
        catch (error) {
            const name = Array.isArray(error) ? (error[0] as FieldValidateError | undefined)?.name : undefined;
            if (props.scrollToError && name) formRef.value?.scrollToField(name);
            throw error;
        }
    }

    const getValues = () => ({ ...values.value });
    const resetValidation = () => formRef.value?.resetValidation();
    function resetFields() {
        const resetValues = getValues();
        for (const field of props.fields) {
            if (field.type === 'switch') resetValues[field.key] = false;
            else if (field.type === 'checkbox') resetValues[field.key] = [];
            else resetValues[field.key] = '';
        }
        values.value = resetValues;
        resetValidation();
        emit('reset');
    }

    defineExpose<CFormInstance>({ validate, resetValidation, resetFields, getValues });
</script>
