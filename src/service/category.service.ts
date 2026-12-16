import { CategoryNotFoundError } from "../errorHandler/CategoryError.js";
import { CategoryRepository } from "../repository/category.repository.js";
import type { CategoryDetail, CategoryTree } from "../types/category.js";
import { AppError } from "../errorHandler/AppError.js";

type CategoryInput = { name: string; parentId?: string | null; isActive?: boolean };
type CategoryPatch = { name?: string; parentId?: string | null; isActive?: boolean };

export class CategoryService {
    constructor(
        private readonly categoryRepository: CategoryRepository
    ){}

    async findAllCategories(): Promise<CategoryTree[]> {
        const categories = await this.categoryRepository.findAllCategories();

        const categoryMap = new Map<string, CategoryTree>(
            categories.map(category => [
                category.id,
                {
                    id: category.id,
                    name: category.name,
                    children: [],
                },
            ]),
        );

        const roots: CategoryTree[] = [];

        for (const category of categories) {
            const current = categoryMap.get(category.id);

            if (!current) continue;

            if (category.parentId) {
                const parent = categoryMap.get(category.parentId);

                if (parent) {
                    parent.children.push(current);
                }
            } else {
                roots.push(current);
            }
        }

        return roots;
    }
    async getRelatedCategoryIds(id: string): Promise<string[]> {
        return this.categoryRepository.getRelatedCategoryIds(id)
    }
    
    async getCategoryById(id: string): Promise<CategoryDetail> {
        const category = await this.categoryRepository.getCategoryById(id);
        if (!category) throw new CategoryNotFoundError();
        return category;
    }

    findAllAdminCategories() {
        return this.categoryRepository.findAllAdminCategories();
    }

    async createCategory(input: CategoryInput) {
        const name = input.name.trim();
        if (!name) throw new AppError("VALIDATION_ERROR", 400, "Category name cannot be empty");
        if (input.parentId) await this.requireActiveParent(input.parentId);
        return this.categoryRepository.createCategory({ ...input, name });
    }

    async updateCategory(id: string, input: CategoryPatch) {
        const existing = await this.categoryRepository.findCategoryParent(id);
        if (!existing) throw new CategoryNotFoundError();
        const data: CategoryPatch = { ...input };
        if (input.name !== undefined) {
            const name = input.name.trim();
            if (!name) throw new AppError("VALIDATION_ERROR", 400, "Category name cannot be empty");
            data.name = name;
        }
        if (input.parentId !== undefined && input.parentId !== null) {
            if (input.parentId === id) {
                throw new AppError("VALIDATION_ERROR", 400, "A category cannot be its own parent");
            }
            await this.requireActiveParent(input.parentId);
            await this.ensureNoCycle(id, input.parentId);
        }
        return this.categoryRepository.updateCategory(id, data);
    }

    async deactivateCategory(id: string) {
        const existing = await this.categoryRepository.findCategoryParent(id);
        if (!existing) throw new CategoryNotFoundError();
        return this.categoryRepository.deactivateCategory(id);
    }

    private async requireActiveParent(parentId: string) {
        const parent = await this.categoryRepository.findCategoryParent(parentId);
        if (!parent || !parent.isActive) {
            throw new AppError("INVALID_CATEGORY_PARENT", 400, "Parent category must exist and be active");
        }
    }

    private async ensureNoCycle(categoryId: string, parentId: string) {
        let currentId: string | null = parentId;
        const visited = new Set<string>();
        while (currentId) {
            if (currentId === categoryId) {
                throw new AppError("INVALID_CATEGORY_PARENT", 400, "Category hierarchy cannot contain a cycle");
            }
            if (visited.has(currentId)) {
                throw new AppError("INVALID_CATEGORY_PARENT", 400, "Existing category hierarchy contains a cycle");
            }
            visited.add(currentId);
            const current = await this.categoryRepository.findCategoryParent(currentId);
            currentId = current?.parentId ?? null;
        }
    }
}