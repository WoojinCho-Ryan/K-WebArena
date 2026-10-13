interface OptionSelectorProps {
    label: string;
    options: string[];
    selectedOption: string;
    onSelect: (option: string) => void;
    disabled?: boolean;
}

const OptionSelector = ({ label, options, selectedOption, onSelect, disabled = false }: OptionSelectorProps) => {
    return (
        <div className="mb-4">
            <label className="block text-sm font-semibold text-gray-800 mb-2">
                {label}
            </label>
            <select
                className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#03C75A] focus:border-[#03C75A] outline-none transition disabled:bg-gray-100 disabled:cursor-not-allowed appearance-none bg-white font-medium"
                value={selectedOption}
                onChange={(e) => onSelect(e.target.value)}
                disabled={disabled}
                aria-label={`${label} 선택`}
                data-testid={`option-select-${label}`}
            >
                <option value="" disabled>
                    {label}을(를) 선택하세요
                </option>
                {options.map((opt) => (
                    <option key={opt} value={opt} data-testid={`option-item-${label}-${opt}`}>
                        {opt}
                    </option>
                ))}
            </select>
        </div>
    );
};

export default OptionSelector;
