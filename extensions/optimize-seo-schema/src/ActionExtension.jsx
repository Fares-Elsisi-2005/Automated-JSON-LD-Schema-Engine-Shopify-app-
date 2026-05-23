 import "@shopify/ui-extensions/preact";
import {render} from 'preact';
import {useEffect, useState} from 'preact/hooks';

export default async () => {
  render(<Extension />, document.body);
}

function Extension() {
  const {close, data} = shopify;
  const [productTitle, setProductTitle] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [schemaPreview, setSchemaPreview] = useState('');

  // 1. Fetch current product information safely via Shopify Admin GraphQL
  useEffect(() => {
    (async function getProductInfo() {
      const getProductQuery = {
        query: `query Product($id: ID!) {
          product(id: $id) {
            title
            variants(first: 1) {
              edges {
                node {
                  price
                }
              }
            }
          }
        }`,
        variables: {id: data.selected[0].id},
      };

      const res = await fetch("shopify:admin/api/graphql.json", {
        method: "POST",
        body: JSON.stringify(getProductQuery),
      });

      if (res.ok) {
        const productData = await res.json();
        const title = productData.data.product.title;
        const price = productData.data.product.variants.edges[0]?.node?.price || "0.00";
        
        setProductTitle(title);
        setProductPrice(price);
      }
    })();
  }, [data.selected]);

  // 2. Logic to build a beautiful Google Structured Data format
  const generateSchema = () => {
    const jsonLd = {
      "@context": "https://schema.org/",
      "@type": "Product",
      "name": productTitle,
      "offers": {
        "@type": "Offer",
        "priceCurrency": "USD",
        "price": productPrice,
        "availability": "https://schema.org/InStock"
      }
    };
    setSchemaPreview(JSON.stringify(jsonLd, null, 2));
  };


  // 3. Logic to save the generated schema into Shopify Metafields
  const saveSchema = async () => {
    if (!schemaPreview) return;

    const saveMetafieldMutation = {
      query: `mutation MetafieldsSet($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            key
            value
          }
          userErrors {
            field
            message
          }
        }
      }`,
      variables: {
        metafields: [
          {
            ownerId: data.selected[0].id, // The current product's ID
            namespace: "seo_engine",
            key: "json_ld",
            value: schemaPreview,
            type: "json"
          }
        ]
      }
    };

    const res = await fetch("shopify:admin/api/graphql.json", {
      method: "POST",
      body: JSON.stringify(saveMetafieldMutation),
    });

    if (res.ok) {
      console.log("Schema successfully saved to Shopify database!");
      close(); // Close the modal popup automatically on success
    } else {
      console.error("Failed to save schema");
    }
  };

  return (
    <s-admin-action>
      <s-stack direction="block" gap="large">
        <s-text size="large">Target Product: <s-text type="strong">{productTitle}</s-text></s-text>
        
        <s-button onClick={generateSchema}>
          Generate JSON-LD Schema
        </s-button>

        {schemaPreview && (
  <s-stack direction="block" gap="small">
    <s-text type="strong">Google Search Schema Preview:</s-text>
    <s-box padding="base" background="surface-muted" border="base" borderRadius="base">
      <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'monospace', fontSize: '12px' }}>
        {schemaPreview}
      </pre>
    </s-box>
  </s-stack>
)}
      </s-stack>

      <s-button slot="primary-action" onClick={saveSchema}>Save the Schema</s-button>
      <s-button slot="secondary-actions" onClick={() => close()}>Cancel</s-button>
    </s-admin-action>
  );
}