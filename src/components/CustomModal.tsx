"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";

interface CustomModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    description: string;
    warning?: string;
    confirmText?: string;
    cancelText?: string;
    modalId: string;
}

export function CustomModal({
    isOpen,
    onClose,
    onConfirm,
    title,
    description,
    warning,
    confirmText,
    cancelText,
    modalId,
}: CustomModalProps) {
    const [dontShowAgain, setDontShowAgain] = useState(false);
    const t = useTranslations("modals");

    useEffect(() => {
        if (isOpen) {
            setDontShowAgain(false);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleConfirm = () => {
        if (dontShowAgain) {
            localStorage.setItem(`inallm_modal_${modalId}`, "hidden");
        }
        onConfirm();
        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-gray-900 border border-gray-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="p-6">
                    <div className="flex items-center justify-between mb-2">
                        <h2 className="text-xl font-semibold text-white">{title}</h2>
                        <button
                            onClick={onClose}
                            className="text-gray-400 hover:text-white transition-colors"
                        >
                            <X size={20} />
                        </button>
                    </div>
                    <p className="text-gray-300 text-sm mb-4">{description}</p>

                    {warning && (
                        <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg p-3 mb-6">
                            <p className="text-orange-400 text-sm font-medium">{warning}</p>
                        </div>
                    )}

                    <div className="flex items-center space-x-2 mb-6">
                        <input
                            type="checkbox"
                            id={`dont-show-${modalId}`}
                            checked={dontShowAgain}
                            onChange={(e) => setDontShowAgain(e.target.checked)}
                            className="w-4 h-4 rounded border-gray-600 bg-gray-800 text-blue-500 focus:ring-blue-500"
                        />
                        <label
                            htmlFor={`dont-show-${modalId}`}
                            className="text-sm text-gray-400 cursor-pointer select-none"
                        >
                            {t("dontShowAgain")}
                        </label>
                    </div>

                    <div className="flex items-center justify-end space-x-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors"
                        >
                            {cancelText || t("cancel")}
                        </button>
                        <button
                            onClick={handleConfirm}
                            className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
                        >
                            {confirmText || t("confirm")}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
