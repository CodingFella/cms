// editor/src/components/fields/SelectInput.jsx

import { ChevronDown } from '@/components/icons';
import { inputClass } from './styles';

/** SelectInput - native select drawn like the other inputs. */
export function SelectInput({ error, children, ...props }) {
  return (
    <div className="relative">
      <select className={`${inputClass(error)} appearance-none pr-9`} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.75 top-1/2 h-1.5 w-2.5 -translate-y-1/2" />
    </div>
  );
}
