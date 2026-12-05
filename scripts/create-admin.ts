import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

async function main() {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log(
      "Usage: npm run create-admin\nRequired env: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL, ADMIN_PASSWORD\nOptional env: ADMIN_NAME",
    );
    return;
  }

  loadEnvFile(path.join(process.cwd(), ".env.local"));
  loadEnvFile(path.join(process.cwd(), ".env"));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const adminEmail = process.env.ADMIN_EMAIL?.trim();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME?.trim() || "Admin Kantin Viktor";

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      "Error: NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di environment atau .env.local.",
    );
    process.exit(1);
  }

  if (!adminEmail || !adminPassword) {
    console.error(
      "Error: ADMIN_EMAIL dan ADMIN_PASSWORD wajib diisi di environment atau .env.local.",
    );
    process.exit(1);
  }

  if (adminPassword.length < 8) {
    console.error("Error: ADMIN_PASSWORD minimal 8 karakter.");
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  let userId: string | null = null;

  const { data: created, error: createError } =
    await supabase.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      user_metadata: {
        full_name: adminName,
      },
    });

  if (created.user) {
    userId = created.user.id;
    console.log(`Akun auth admin baru dibuat: ${adminEmail}`);
  } else if (
    createError?.message.toLowerCase().includes("already") ||
    createError?.message.toLowerCase().includes("registered")
  ) {
    const { data: listData, error: listErr } =
      await supabase.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
    if (listErr) {
      console.error("Gagal mencari user yang sudah terdaftar:", listErr.message);
      process.exit(1);
    }
    const existing = listData.users.find(
      (u) => u.email?.toLowerCase() === adminEmail.toLowerCase(),
    );
    if (!existing) {
      console.error("User sudah ada tetapi tidak ditemukan pada listUsers.");
      process.exit(1);
    }
    userId = existing.id;
    const { error: updAuthErr } = await supabase.auth.admin.updateUserById(
      userId,
      {
        password: adminPassword,
        email_confirm: true,
      },
    );
    if (updAuthErr) {
      console.error("Gagal memperbarui password admin:", updAuthErr.message);
      process.exit(1);
    }
    console.log(`Akun auth admin diperbarui: ${adminEmail}`);
  } else {
    console.error("Gagal membuat akun auth admin:", createError?.message);
    process.exit(1);
  }

  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      id: userId,
      full_name: adminName,
      role: "admin",
      is_profile_complete: true,
      tenant_approval_status: "approved",
    },
    { onConflict: "id" },
  );

  if (profileError) {
    console.error("Gagal mengatur role admin pada profiles:", profileError.message);
    process.exit(1);
  }

  console.log(`Sukses! Admin siap masuk lewat /masuk (${adminEmail}, role=admin).`);
}

main().catch((err) => {
  console.error("Terjadi kesalahan:", err instanceof Error ? err.message : err);
  process.exit(1);
});
