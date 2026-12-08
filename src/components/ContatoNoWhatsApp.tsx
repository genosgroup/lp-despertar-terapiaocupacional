"use client";

import { useEffect } from "react";
import { registrarContato } from "@/lib/conversao";
import { NOME_DA_PAGINA } from "@/lib/medicao";

/**
 * Conta o Contact (Meta) e a conversao de contato (Google Ads) no clique de
 * qualquer botao de WhatsApp da pagina, como o "Quero conhecer melhor os
 * servicos" do topo. Ficam de fora:
 * - os links dentro do formulario e da confirmacao, que o <Formulario> ja conta;
 * - a area para profissionais de saude, que nao e contato de paciente.
 */
export default function ContatoNoWhatsApp() {
  useEffect(() => {
    function aoClicar(e: MouseEvent) {
      const alvo = e.target instanceof Element ? e.target : null;
      const link = alvo?.closest('a[href*="wa.me/"]');
      if (!link || link.closest(".dsp-lp-form, #para-profissionais")) return;
      registrarContato(NOME_DA_PAGINA);
    }
    document.addEventListener("click", aoClicar);
    return () => document.removeEventListener("click", aoClicar);
  }, []);
  return null;
}
