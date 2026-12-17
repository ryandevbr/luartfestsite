# Lu Art Fest — Festas e Decoração

Site institucional, catálogo de locação **Pegue e Monte**, acervo de peças, galeria de eventos, montador de orçamento via WhatsApp e painel administrativo (`/admin`) da **Lu Art Fest**.

## Stack

- **Vite** + **React** + **TypeScript**
- **TanStack Start / Router** + **TanStack Query**
- **Tailwind CSS** + **Radix UI**
- **Supabase** (banco de dados, autenticação e storage)

## Variáveis de ambiente

Configure um arquivo `.env` na raiz do projeto (e as mesmas variáveis nas configurações do projeto na Vercel):

```env
VITE_SUPABASE_URL="https://seu-projeto.supabase.co"
VITE_SUPABASE_ANON_KEY="sua-chave-publica-anon-ou-publishable"

# Usadas no servidor / rotas de API (/api/public/media/*)
SUPABASE_URL="https://seu-projeto.supabase.co"
SUPABASE_PUBLISHABLE_KEY="sua-chave-publica-anon-ou-publishable"
```

## Comandos

```bash
# Instalar dependências
npm install

# Rodar em desenvolvimento
npm run dev

# Gerar build de produção
npm run build
```

Outros comandos úteis:

- `npm run preview` — pré-visualiza o build de produção localmente
- `npm run test` — executa os testes unitários com Vitest
- `npm run lint` — executa o ESLint

```
luartfestsite
├─ .env
├─ .prettierignore
├─ .prettierrc
├─ AGENTS.md
├─ components.json
├─ drizzle
│  ├─ migrations
│  │  ├─ 0000_create_catalog_schema.sql
│  │  └─ meta
│  │     ├─ 0000_snapshot.json
│  │     └─ _journal.json
│  └─ schema.ts
├─ drizzle.config.ts
├─ eslint.config.js
├─ package-lock.json
├─ package.json
├─ public
│  ├─ favicon.png
│  └─ robots.txt
├─ README.md
├─ roadmap.md
├─ src
│  ├─ assets
│  │  ├─ gal1.webp.asset.json
│  │  ├─ gal2.webp.asset.json
│  │  ├─ gal3.webp.asset.json
│  │  ├─ gal4.webp.asset.json
│  │  ├─ gal5.webp.asset.json
│  │  ├─ gal6.webp.asset.json
│  │  ├─ gal7.webp.asset.json
│  │  ├─ gal8.webp.asset.json
│  │  ├─ gal9.webp.asset.json
│  │  ├─ hero.webp.asset.json
│  │  ├─ kit101a.webp.asset.json
│  │  ├─ kit101b.webp.asset.json
│  │  ├─ kit102a.webp.asset.json
│  │  ├─ kit102b.webp.asset.json
│  │  ├─ kit201a.webp.asset.json
│  │  ├─ kit201b.webp.asset.json
│  │  ├─ kit301a.webp.asset.json
│  │  ├─ kit301b.webp.asset.json
│  │  ├─ kit401a.webp.asset.json
│  │  ├─ kit401b.webp.asset.json
│  │  ├─ kit501a.webp.asset.json
│  │  ├─ kit501b.webp.asset.json
│  │  ├─ logo.png.asset.json
│  │  ├─ p_arco.webp.asset.json
│  │  ├─ p_bandeja.webp.asset.json
│  │  ├─ p_boleira.webp.asset.json
│  │  ├─ p_cavalete.webp.asset.json
│  │  ├─ p_cilindros.webp.asset.json
│  │  ├─ p_doceira.webp.asset.json
│  │  ├─ p_mesa.webp.asset.json
│  │  ├─ p_painel.webp.asset.json
│  │  ├─ p_tapete.webp.asset.json
│  │  └─ p_vaso.webp.asset.json
│  ├─ components
│  │  ├─ admin
│  │  │  ├─ AdminGallery.tsx
│  │  │  ├─ AdminKits.tsx
│  │  │  ├─ AdminLogin.tsx
│  │  │  ├─ AdminPieces.tsx
│  │  │  ├─ AdminSettings.tsx
│  │  │  ├─ ConfirmDelete.tsx
│  │  │  └─ ImageUpload.tsx
│  │  ├─ BrandIcons.tsx
│  │  ├─ CartSheet.tsx
│  │  ├─ home
│  │  │  ├─ BudgetBuilder.tsx
│  │  │  ├─ Catalog.tsx
│  │  │  ├─ FilterTabs.tsx
│  │  │  ├─ Gallery.tsx
│  │  │  ├─ Hero.tsx
│  │  │  ├─ KitCard.tsx
│  │  │  ├─ KitDetailDialog.tsx
│  │  │  ├─ Services.tsx
│  │  │  ├─ SoundSection.tsx
│  │  │  └─ Testimonials.tsx
│  │  ├─ SiteFooter.tsx
│  │  ├─ SiteHeader.tsx
│  │  ├─ SplashScreen.tsx
│  │  ├─ ui
│  │  │  ├─ accordion.tsx
│  │  │  ├─ alert-dialog.tsx
│  │  │  ├─ alert.tsx
│  │  │  ├─ aspect-ratio.tsx
│  │  │  ├─ avatar.tsx
│  │  │  ├─ badge.tsx
│  │  │  ├─ breadcrumb.tsx
│  │  │  ├─ button.tsx
│  │  │  ├─ calendar.tsx
│  │  │  ├─ card.tsx
│  │  │  ├─ carousel.tsx
│  │  │  ├─ chart.tsx
│  │  │  ├─ checkbox.tsx
│  │  │  ├─ collapsible.tsx
│  │  │  ├─ command.tsx
│  │  │  ├─ context-menu.tsx
│  │  │  ├─ dialog.tsx
│  │  │  ├─ drawer.tsx
│  │  │  ├─ dropdown-menu.tsx
│  │  │  ├─ form.tsx
│  │  │  ├─ hover-card.tsx
│  │  │  ├─ input-otp.tsx
│  │  │  ├─ input.tsx
│  │  │  ├─ label.tsx
│  │  │  ├─ menubar.tsx
│  │  │  ├─ navigation-menu.tsx
│  │  │  ├─ pagination.tsx
│  │  │  ├─ popover.tsx
│  │  │  ├─ progress.tsx
│  │  │  ├─ radio-group.tsx
│  │  │  ├─ resizable.tsx
│  │  │  ├─ scroll-area.tsx
│  │  │  ├─ select.tsx
│  │  │  ├─ separator.tsx
│  │  │  ├─ sheet.tsx
│  │  │  ├─ sidebar.tsx
│  │  │  ├─ skeleton.tsx
│  │  │  ├─ slider.tsx
│  │  │  ├─ sonner.tsx
│  │  │  ├─ switch.tsx
│  │  │  ├─ table.tsx
│  │  │  ├─ tabs.tsx
│  │  │  ├─ textarea.tsx
│  │  │  ├─ toggle-group.tsx
│  │  │  ├─ toggle.tsx
│  │  │  └─ tooltip.tsx
│  │  └─ WhatsAppFab.tsx
│  ├─ config
│  │  └─ store.config.ts
│  ├─ data
│  │  └─ local-data.ts
│  ├─ hooks
│  │  ├─ use-auth.ts
│  │  ├─ use-budget.tsx
│  │  ├─ use-cart.tsx
│  │  └─ use-mobile.tsx
│  ├─ integrations
│  │  └─ supabase
│  │     ├─ auth-attacher.ts
│  │     ├─ auth-middleware.ts
│  │     ├─ client.server.ts
│  │     ├─ client.ts
│  │     └─ types.ts
│  ├─ lib
│  │  ├─ error-capture.ts
│  │  ├─ error-page.ts
│  │  ├─ queries.ts
│  │  ├─ utils.ts
│  │  ├─ whatsapp.test.ts
│  │  └─ whatsapp.ts
│  ├─ router.tsx
│  ├─ routes
│  │  ├─ admin.tsx
│  │  ├─ api
│  │  │  └─ public
│  │  │     └─ media.$.ts
│  │  ├─ index.tsx
│  │  ├─ README.md
│  │  ├─ reset-password.tsx
│  │  └─ __root.tsx
│  ├─ routeTree.gen.ts
│  ├─ server.ts
│  ├─ services
│  │  └─ supabaseService.ts
│  ├─ start.ts
│  ├─ styles.css
│  ├─ test
│  │  ├─ app-routing.test.tsx
│  │  └─ setup.ts
│  └─ types
│     └─ catalog.ts
├─ supabase
│  └─ config.toml
├─ tsconfig.json
├─ vercel.json
├─ vite.config.ts
└─ vitest.config.ts

```