import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '../../components/ui/index.ts';
import type { CompareFilterType } from '../../hooks/compare.hook.tsx';
import { useCropTypeOptions } from '../../hooks/use-crop-type-label.ts';
import { FilterCollapse } from './filter-collapse.component';

export const TipocultivoFilterCollapse = (
  {
    filters,
    setFilters,
  }: {
    filters: CompareFilterType,
    setFilters: (f: CompareFilterType) => void,
  }
) => {
  const [enabled, setEnabled] = useState<boolean>(false);
  const { t } = useTranslation();
  const cropTypeOptions = useCropTypeOptions();

  return (
    <FilterCollapse
      title={t('compare.filters.cropType')}
      enabled={enabled}
      onToggle={(isEnabled) => {
        setEnabled(isEnabled);
        if (!isEnabled) setFilters({ ...filters, tipoCultivo: undefined });
      }}
    >
      <Select
        aria-label={t('compare.filters.cropType')}
        value={filters.tipoCultivo}
        defaultValue={t('compare.filters.selectType')}
        onChange={(e) => {
          setFilters({ ...filters, tipoCultivo: e.target.value });
        }}
      >
        <option disabled>{t('compare.filters.selectType')}</option>
        {cropTypeOptions.map(({ value, label }) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </Select>
    </FilterCollapse>
  );
}
