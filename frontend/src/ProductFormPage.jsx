
import { useEffect, useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import "./catalog-theme.css";

import logo from "./assets/logo-azneo-full.png";

import {
  createProduct,
  updateProduct,
  resolveImageUrl,
} from "./api.js";

const PRODUCT_CATEGORIES = [
  "Teclados",
  "Mouses",
  "Hardwares",
  "Monitores",
  "Cadeiras",
  "Mesas",
];

function createInitialForm(product) {
  return {
    name: product?.product_name ?? "",
    description: product?.description ?? "",
    brand: product?.brand ?? "",
    category: product?.category ?? "",
    price: product?.price ?? "",
    stock: product?.stock ?? "",
    barcode: product?.barcode ?? "",
    discount: product?.discount ?? "",
    discount_type: product?.discount_type || "percentage",
  };
}

function Field({ label, id, type = "text", ...props }) {
  const [focused, setFocused] = useState(false);
  const Tag = type === "textarea" ? "textarea" : "input";

  return (
    <div className={`az-field-group ${focused ? "focused" : ""}`}>
      <label className="az-field-label" htmlFor={id}>
        <span className="node" />
        {label}
      </label>

      <Tag
        id={id}
        type={type === "textarea" ? undefined : type}
        className="form-control"
        onFocus={() => setFocused(true)}
        onBlur={(e) => setFocused(Boolean(e.target.value))}
        {...props}
      />
    </div>
  );
}

export default function ProductFormPage({
  mode = "create",
  product,
  onDone,
  onCancel,
}) {
  const isEdit = mode === "edit";

  const [form, setForm] = useState(() => createInitialForm(product));
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(
    isEdit ? resolveImageUrl(product?.image_url) : null
  );

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Sincroniza os campos quando os dados do produto chegam ou mudam.
  useEffect(() => {
    if (!isEdit || !product) return;

    setForm(createInitialForm(product));
    setImageFile(null);
    setPreviewUrl(resolveImageUrl(product.image_url));
    setError("");
  }, [isEdit, product]);

  // Libera apenas URLs temporárias criadas para novas imagens.
  useEffect(() => {
    return () => {
      if (previewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleChange = (field) => (e) => {
    const value = e.target.value;

    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleBarcodeChange = (e) => {
    const onlyNumbers = e.target.value
      .replace(/\D/g, "")
      .slice(0, 13);

    setForm((previous) => ({
      ...previous,
      barcode: onlyNumbers,
    }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Selecione um arquivo de imagem válido.");
      e.target.value = "";
      return;
    }

    setError("");
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Se o campo estiver vazio durante a edição, preserva o código original.
    const barcodeToSave = (
      form.barcode || (isEdit ? product?.barcode : "")
    ).trim();

    if (
      !form.name.trim() ||
      !form.brand.trim() ||
      !form.category ||
      !form.description.trim() ||
      !barcodeToSave
    ) {
      setError(
        "Preencha nome, marca, categoria, código de barras e descrição."
      );
      return;
    }

    if (!/^\d{13}$/.test(barcodeToSave)) {
      setError("O código de barras deve conter exatamente 13 números.");
      return;
    }

    if (!Number.isFinite(Number(form.price)) || Number(form.price) <= 0) {
      setError("Informe um preço válido.");
      return;
    }

    if (
      form.stock === "" ||
      Number(form.stock) < 0 ||
      !Number.isInteger(Number(form.stock))
    ) {
      setError("Informe uma quantidade de estoque válida.");
      return;
    }

    if (!isEdit && !imageFile) {
      setError("Selecione uma imagem para o produto.");
      return;
    }

    let discountValue = 0;

    if (isEdit && form.discount !== "") {
      discountValue = Number(form.discount);

      if (!Number.isInteger(discountValue) || discountValue <= 0) {
        setError("Informe um desconto inteiro maior que zero.");
        return;
      }

      if (
        form.discount_type === "percentage" &&
        discountValue > 100
      ) {
        setError("O desconto percentual não pode ultrapassar 100%.");
        return;
      }

      if (
        form.discount_type === "fixed" &&
        discountValue >= Number(form.price)
      ) {
        setError("O desconto fixo deve ser menor que o preço do produto.");
        return;
      }
    }

    setError("");
    setSaving(true);

    try {
      const formData = new FormData();

      formData.append("name", form.name.trim());
      formData.append("description", form.description.trim());
      formData.append("brand", form.brand.trim());
      formData.append("category", form.category);
      formData.append("price", String(Number(form.price)));
      formData.append("stock", String(Number(form.stock)));

      // Sempre envia o código de barras, inclusive na edição.
      formData.append("barcode", barcodeToSave);

      if (imageFile) {
        formData.append("image", imageFile);
      }

      if (isEdit) {
        formData.append("discount", String(discountValue));
        formData.append(
          "discount_type",
          discountValue > 0 ? form.discount_type : "percentage"
        );
      }

      const result = isEdit
        ? await updateProduct(product.id_product, formData)
        : await createProduct(formData);

      onDone?.(result);
    } catch (err) {
      if (err.status === 409) {
        setError(
          "Já existe um produto com esse nome ou código de barras."
        );
      } else {
        setError(err.message || "Erro ao salvar produto.");
      }
    } finally {
      setSaving(false);
    }
  };

  const discountedPrice = (() => {
    if (!isEdit || form.discount === "") return null;

    const discount = Number(form.discount);
    const price = Number(form.price);

    if (
      !Number.isFinite(discount) ||
      !Number.isFinite(price) ||
      discount <= 0
    ) {
      return null;
    }

    if (form.discount_type === "percentage") {
      return price * (1 - discount / 100);
    }

    return price - discount;
  })();

  return (
    <div className="az-catalog">
      <header className="az-topbar">
        <img
          src={logo}
          alt="AZNEO"
          className="az-topbar-logo"
        />

        <button
          type="button"
          className="az-back-link"
          onClick={onCancel}
        >
          ← Voltar
        </button>
      </header>

      <main className="az-detail-main">
        <div className="az-form-card">
          <div className="az-form-title">
            {isEdit ? "Editar produto" : "Adicionar produto"}
          </div>

          <div className="az-form-caption">
            {isEdit
              ? "Atualize as informações do produto."
              : "Preencha os dados do produto que você quer anunciar."}
          </div>

          {error && (
            <div className="az-error-box mono mb-3">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <Field
              label="Nome do produto"
              id="productName"
              placeholder="Ex: Mouse Gamer XPTO"
              value={form.name}
              onChange={handleChange("name")}
            />

            <Field
              label="Marca"
              id="productBrand"
              placeholder="Ex: Logitech"
              value={form.brand}
              onChange={handleChange("brand")}
            />

            <div className="az-field-group">
              <label className="az-field-label" htmlFor="productCategory">
                <span className="node" />
                Categoria
              </label>

              <select
                id="productCategory"
                className="form-control"
                value={form.category}
                onChange={handleChange("category")}
                required
              >
                <option value="">Selecione uma categoria</option>
                {PRODUCT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <Field
              label="Código de barras"
              id="productBarcode"
              type="text"
              inputMode="numeric"
              maxLength={13}
              placeholder="Ex: 7891234567890"
              value={form.barcode}
              onChange={handleBarcodeChange}
            />

            <div className="d-flex gap-3">
              <div className="flex-fill">
                <Field
                  label="Preço (R$)"
                  id="productPrice"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0,00"
                  value={form.price}
                  onChange={handleChange("price")}
                />
              </div>

              <div className="flex-fill">
                <Field
                  label="Estoque"
                  id="productStock"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  value={form.stock}
                  onChange={handleChange("stock")}
                />
              </div>
            </div>

            {isEdit && (
              <div className="az-field-group">
                <label className="az-field-label">
                  <span className="node" />
                  Desconto do produto
                </label>

                <div className="d-flex gap-3">
                  <div className="flex-fill">
                    <input
                      type="number"
                      className="form-control"
                      min="0"
                      step="1"
                      placeholder="Sem desconto"
                      value={form.discount}
                      onChange={handleChange("discount")}
                    />
                  </div>

                  <div className="flex-fill">
                    <select
                      className="form-control"
                      value={form.discount_type}
                      onChange={handleChange("discount_type")}
                    >
                      <option value="percentage">Percentual (%)</option>
                      <option value="fixed">Valor fixo (R$)</option>
                    </select>
                  </div>
                </div>

                <small className="az-sub d-block mt-2">
                  Deixe o campo vazio para remover o desconto.
                </small>

                {discountedPrice !== null &&
                  discountedPrice >= 0 && (
                    <div className="mt-3">
                      <span className="az-sub">
                        Preço promocional calculado:
                      </span>
                      <div className="mono">
                        {discountedPrice.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </div>
                    </div>
                  )}
              </div>
            )}

            <div className="az-field-group">
              <label className="az-field-label" htmlFor="productImage">
                <span className="node" />
                Imagem do produto
              </label>

              <div className="az-file-upload">
                <input
                  id="productImage"
                  type="file"
                  accept="image/*"
                  className="az-file-input"
                  onChange={handleImageChange}
                />

                <label htmlFor="productImage" className="az-file-button">
                  <span className="az-file-icon">+</span>
                  Selecionar imagem
                </label>

                <span className="az-file-name">
                  {imageFile
                    ? imageFile.name
                    : isEdit
                    ? "Selecionar nova imagem"
                    : "Nenhuma imagem selecionada"}
                </span>
              </div>
            </div>

            {previewUrl && (
              <div className="az-image-preview-wrap">
                <img
                  src={previewUrl}
                  alt="Pré-visualização"
                  className="az-image-preview"
                />
              </div>
            )}

            <Field
              label="Descrição"
              id="productDescription"
              type="textarea"
              rows={4}
              placeholder="Detalhes sobre o produto"
              value={form.description}
              onChange={handleChange("description")}
            />

            <button
              type="submit"
              className="btn az-btn w-100 mt-2"
              disabled={saving}
            >
              {saving
                ? "Salvando..."
                : isEdit
                ? "Salvar alterações"
                : "Adicionar produto"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
