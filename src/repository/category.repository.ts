import { prisma } from "../database/prisma.js";
import type { CategoryDetail } from "../types/category.js";

export class CategoryRepository {

    async findAllAdminCategories() {
        return prisma.category.findMany({
            orderBy: [{ parentId: "asc" }, { name: "asc" }],
            include: { specs: true },
        });
    }

    async findCategoryParent(id: string) {
        return prisma.category.findUnique({
            where: { id },
            select: { id: true, parentId: true, isActive: true },
        });
    }

    async createCategory(data: { name: string; parentId?: string | null; isActive?: boolean }) {
        return prisma.category.create({
            data: {
                name: data.name,
                parentId: data.parentId ?? null,
                isActive: data.isActive ?? true,
            },
            include: { specs: true },
        });
    }

    async updateCategory(
        id: string,
        data: { name?: string; parentId?: string | null; isActive?: boolean },
    ) {
        return prisma.category.update({
            where: { id },
            data,
            include: { specs: true },
        });
    }

    async deactivateCategory(id: string) {
        return prisma.category.update({
            where: { id },
            data: { isActive: false },
        });
    }

    async findAllCategories() {
        const categories = await prisma.category.findMany({
            where: { isActive: true },
            select: {
                id: true,
                name: true,
                parentId: true,
            },
        });
        return categories;
    }

    async getCategoryById(id: string):Promise<CategoryDetail | null> {
        const category = await prisma.category.findUnique({
            where: { id },
            include: {
                parent: true,
                children: true,
                specs: true,
            },
        });
        return category;
    }

    async getRelatedCategoryIds(id: string): Promise<string[]> {
        const categories = await prisma.category.findMany({
            select: { id: true, parentId: true },
        });

        const map = new Map(categories.map(category => [category.id, category]));

        if (!map.has(id)) {
            throw new Error("Category not found");
        }

        const visited = new Set<string>();
        const queue = [id];

        while (queue.length > 0) {
            const currentId = queue.shift()!;

            if (visited.has(currentId)) continue;
            visited.add(currentId);

            const current = map.get(currentId);
            if (!current) continue;

            const parentId = current.parentId;
            if (parentId && !visited.has(parentId)) {
                queue.push(parentId);
            }

            const children = categories.filter(category => category.parentId === currentId);
            for (const child of children) {
                if (!visited.has(child.id)) {
                    queue.push(child.id);
                }
            }
        }

        return Array.from(visited);
    }
}