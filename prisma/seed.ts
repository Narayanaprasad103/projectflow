import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
    const user = await prisma.user.upsert({
        where: { email: 'admin@example.com' },
        update: {},
        create: {
            email: 'admin@example.com',
            name: 'Admin User',
            passwordHash: 'hashedpassword', // In a real app, hash this properly
            avatarLetter: 'A',
        },
    })

    // Create a default project
    const project = await prisma.project.upsert({
        where: { key: 'GEN' },
        update: {},
        create: {
            name: 'General Project',
            key: 'GEN',
            tagColor: '#FF5733',
        },
    })

    console.log({ user, project })
}

main()
    .then(async () => {
        await prisma.$disconnect()
    })
    .catch(async (e) => {
        console.error(e)
        await prisma.$disconnect()
        process.exit(1)
    })
