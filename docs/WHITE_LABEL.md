# White Label — WooMobzy

## Regras de Personalização

- Revendas autorizadas (`RESELLER_ADMIN`) podem personalizar nome comercial, logo, favicon, cor primária e domínio personalizado via `BrandingContext`.
- **Proteção do Ambiente Global**: O ambiente Mega Admin (`/platform/*`, `/megaadmin/*`) **sempre** preserva a identidade institucional **WooMobzy** e nunca sofre sobrescrita por cores ou logos de revendas ou clientes (`SettingsContext` e `BrandingContext`).
- **Validação de Segurança**: Apenas cores hexadecimais válidas (`^#[0-9a-fA-F]{6}$`) são aceitas; CSS arbitrário não é permitido.
