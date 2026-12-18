import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import { createRequire } from "node:module";
import { categoryGrpcService } from "./category.service.js";
import { categorySpecGrpcService } from "./category-spec.service.js";
import { sellerDetailsGrpcService } from "./user-details.service.js";

const require = createRequire(import.meta.url);

export const startGrpcServer = async () => {
    const categoryProtoPath = require.resolve("@Fiandriananaprime/nova_grpc/proto/category.proto");
    const categoryPackageDefinition = await protoLoader.load(categoryProtoPath);
    const categoryGrpcObject = grpc.loadPackageDefinition(categoryPackageDefinition);
    const categoryPackage = categoryGrpcObject["category"] as any;

    const categorySpecProtoPath = require.resolve("@Fiandriananaprime/nova_grpc/proto/category-spec.proto");
    const categorySpecPackageDefinition = await protoLoader.load(categorySpecProtoPath);
    const categorySpecGrpcObject = grpc.loadPackageDefinition(categorySpecPackageDefinition);
    const categorySpecPackage = categorySpecGrpcObject["categoryspec"] as any;

    const userDetailsProtoPath = require.resolve("@Fiandriananaprime/nova_grpc/proto/user-details.proto");
    const userDetailsPackageDefinition = await protoLoader.load(userDetailsProtoPath);
    const userDetailsGrpcObject = grpc.loadPackageDefinition(userDetailsPackageDefinition);
    const userDetailsPackage = userDetailsGrpcObject["userdetails"] as any;

    const server = new grpc.Server();
    server.addService(categoryPackage.CategoryService.service, categoryGrpcService);
    server.addService(categorySpecPackage.CategorySpecService.service, categorySpecGrpcService);
    server.addService(userDetailsPackage.SellerDetailsService.service, sellerDetailsGrpcService);

    await new Promise<void>((resolve, reject) => {
        server.bindAsync(
            `0.0.0.0:${process.env["STORE_GRPC_PORT"] ?? "9095"}`,
            grpc.ServerCredentials.createInsecure(),
            (error) => {
                if (error) return reject(error);

                console.log(`gRPC server running on port ${process.env["STORE_GRPC_PORT"] ?? "9095"}`);
                resolve();
            }
        );
    });
};
