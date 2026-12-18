import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export type SellerBusinessDetails = {
  businessType: "individual" | "company";
  taxId: string;
  registrationNumber: string;
};

let clientPromise: Promise<any> | undefined;

const getClient = async () => {
  if (!clientPromise) {
    clientPromise = (async () => {
      const protoPath = require.resolve("@Fiandriananaprime/nova_grpc/proto/seller.proto");
      const packageDefinition = await protoLoader.load(protoPath);
      const grpcObject = grpc.loadPackageDefinition(packageDefinition);
      const sellerPackage = grpcObject["seller"] as any;
      const isProduction = process.env["NODE_ENV"] === "production";
      const address = process.env["ADMIN_GRPC_ADDRESS"] || (isProduction ? "" : "localhost:50052");
      if (!address) {
        throw new Error("ADMIN_GRPC_ADDRESS is required in production");
      }

      let credentials: grpc.ChannelCredentials;
      if (process.env["NODE_ENV"] === "production") {
        const rootCertificate = process.env["ADMIN_GRPC_ROOT_CERT_BASE64"] ?? "";
        if (!rootCertificate) {
          throw new Error("ADMIN_GRPC_ROOT_CERT_BASE64 is required in production");
        }
        credentials = grpc.credentials.createSsl(Buffer.from(rootCertificate, "base64"));
      } else {
        credentials = grpc.credentials.createInsecure();
      }

      return new sellerPackage.SellerBusinessService(address, credentials);
    })().catch((error) => {
      // Allow a later retry after configuration is corrected.
      clientPromise = undefined;
      throw error;
    });
  }

  return clientPromise;
};

export const getSellerBusinessDetails = async (
  sellerId: string,
): Promise<SellerBusinessDetails> => {
  const token = process.env["INTERNAL_SERVICE_TOKEN"] ?? "";
  if (Buffer.byteLength(token, "utf8") < 32) {
    throw new Error("INTERNAL_SERVICE_TOKEN must contain at least 32 bytes for Admin gRPC calls");
  }

  const client = await getClient();
  const metadata = new grpc.Metadata();
  metadata.set("x-internal-service-token", token);

  return new Promise((resolve, reject) => {
    client.GetSellerBusinessDetails(
      { sellerId },
      metadata,
      (error: grpc.ServiceError | null, response: SellerBusinessDetails) => {
        if (error) return reject(error);
        resolve(response);
      },
    );
  });
};
