"use client";
import { useState } from "react";
import { Chip } from "./ui";
import { GrowthSim } from "./GrowthSim";
import { LoanSim } from "./LoanSim";

export function SimView() {
    const [mode, setMode] = useState<"loan" | "growth">("loan");
    return (
        <div className="fade-in space-y-4">
            <div className="flex gap-2">
                <Chip active={mode === "loan"} onClick={() => setMode("loan")}>
                    대출 상환
                </Chip>
                <Chip active={mode === "growth"} onClick={() => setMode("growth")}>
                    자산 성장
                </Chip>
            </div>
            {mode === "loan" ? <LoanSim /> : <GrowthSim />}
        </div>
    );
}